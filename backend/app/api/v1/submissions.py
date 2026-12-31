import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.auth.dependencies import require_role
from app.auth.middleware import get_current_user
from app.db.session import get_db
from app.models.submission import Submission, SubmissionResult
from app.models.user import User, UserRole
from app.schemas.submission import SubmissionCreate, SubmissionRead
from app.services.class_service import get_class_by_id, is_student_enrolled
from app.services.problem_service import get_problem_by_id
from app.services.submission_service import (
    SubmissionLimitReachedError,
    create_submission,
    read_submission_as,
)

router = APIRouter(tags=["submissions"])


@router.post(
    "/problems/{problem_id}/submissions",
    response_model=SubmissionRead,
    status_code=status.HTTP_202_ACCEPTED,
)
async def create_submission_endpoint(
    problem_id: uuid.UUID,
    body: SubmissionCreate,
    background_tasks: BackgroundTasks,
    student: User = Depends(require_role("student")),
    db: AsyncSession = Depends(get_db),
) -> SubmissionRead:
    problem = await get_problem_by_id(problem_id, db)
    if problem is None or not problem.is_published:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Problem not found")

    enrolled = await is_student_enrolled(problem.class_id, student.id, db)
    if not enrolled:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)

    # Validate language
    if body.language not in problem.allowed_languages:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Language '{body.language}' not allowed for this problem",
        )

    try:
        submission = await create_submission(problem, student.id, body, db)
    except SubmissionLimitReachedError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Submission limit ({problem.submission_limit}) reached",
        ) from exc

    # Kick off background execution
    background_tasks.add_task(_run_submission_bg, submission.id)

    return read_submission_as(student, submission)


async def _run_submission_bg(submission_id: uuid.UUID) -> None:
    from app.services.execution.runner import run_submission
    await run_submission(submission_id)


@router.get("/problems/{problem_id}/submissions", response_model=list[SubmissionRead])
async def list_submissions(
    problem_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[SubmissionRead]:
    problem = await get_problem_by_id(problem_id, db)
    if problem is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)

    is_teacher = current_user.role == UserRole.teacher

    if current_user.role == UserRole.student:
        query = (
            select(Submission)
            .where(Submission.problem_id == problem_id, Submission.student_id == current_user.id)
            .options(selectinload(Submission.results).selectinload(SubmissionResult.test_case))
            .order_by(Submission.submitted_at.desc())
        )
    elif is_teacher:
        class_ = await get_class_by_id(problem.class_id, db)
        if class_ is None or class_.teacher_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
        query = (
            select(Submission)
            .where(Submission.problem_id == problem_id)
            .options(selectinload(Submission.results), selectinload(Submission.student))
            .order_by(Submission.submitted_at.desc())
        )
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)

    result = await db.execute(query)
    subs = result.scalars().all()

    out = []
    for s in subs:
        data = read_submission_as(current_user, s)
        if is_teacher:
            data.student_name = s.student.name
        out.append(data)
    return out


@router.get("/submissions/{submission_id}", response_model=SubmissionRead)
async def get_submission(
    submission_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SubmissionRead:
    result = await db.execute(
        select(Submission)
        .where(Submission.id == submission_id)
        .options(selectinload(Submission.results).selectinload(SubmissionResult.test_case))
    )
    submission = result.scalar_one_or_none()
    if submission is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)

    # Access check
    if current_user.role == UserRole.student:
        if submission.student_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    elif current_user.role == UserRole.teacher:
        problem = await get_problem_by_id(submission.problem_id, db)
        if problem:
            class_ = await get_class_by_id(problem.class_id, db)
            if class_ is None or class_.teacher_id != current_user.id:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)

    return read_submission_as(current_user, submission)
