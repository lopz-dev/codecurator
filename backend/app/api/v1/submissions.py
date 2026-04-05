import asyncio
import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.auth.dependencies import require_role
from app.auth.middleware import get_current_user
from app.db.session import get_db
from app.models.submission import Submission, SubmissionStatus
from app.models.user import User, UserRole
from app.schemas.submission import SubmissionCreate, SubmissionRead
from app.services.class_service import get_class_by_id, is_student_enrolled
from app.services.problem_service import get_problem_by_id
from app.services.test_case_service import get_latest_version

router = APIRouter(tags=["submissions"])


@router.post(
    "/problems/{problem_id}/submissions",
    response_model=SubmissionRead,
    status_code=status.HTTP_202_ACCEPTED,
)
async def create_submission(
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

    # Check submission limit
    if problem.submission_limit is not None:
        count_result = await db.execute(
            select(Submission)
            .where(
                and_(
                    Submission.problem_id == problem_id,
                    Submission.student_id == student.id,
                )
            )
        )
        count = len(count_result.scalars().all())
        if count >= problem.submission_limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Submission limit ({problem.submission_limit}) reached",
            )

    # Get latest test case version
    latest_version = await get_latest_version(problem_id, db)

    submission = Submission(
        problem_id=problem_id,
        student_id=student.id,
        language=body.language,
        code=body.code,
        status=SubmissionStatus.pending,
        test_case_version_id=latest_version.id if latest_version else None,
    )
    db.add(submission)
    await db.commit()

    result = await db.execute(
        select(Submission)
        .where(Submission.id == submission.id)
        .options(selectinload(Submission.results))
    )
    submission = result.scalar_one()

    # Kick off background execution
    background_tasks.add_task(_run_submission_bg, submission.id)

    return SubmissionRead.model_validate(submission)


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
            .options(selectinload(Submission.results))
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
        data = SubmissionRead.model_validate(s)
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
        .options(selectinload(Submission.results))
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

    # For students: strip expected_output from hidden test case results
    # (actual_output is shown as pass/fail only for hidden cases — handled in schema/frontend)
    return SubmissionRead.model_validate(submission)
