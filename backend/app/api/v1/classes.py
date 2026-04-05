import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import require_role
from app.auth.middleware import get_current_user
from app.db.session import get_db
from app.models.notification import NotificationType
from app.models.problem import Problem
from app.models.submission import Submission, SubmissionResult, SubmissionStatus
from app.models.user import User, UserRole
from app.schemas.class_ import (
    ClassCreate,
    ClassRead,
    ClassUpdate,
    EnrollRequest,
    LeaderboardSettingsUpdate,
)
from app.schemas.user import UserRead
from app.services.class_service import (
    archive_class,
    create_class,
    enroll_student,
    get_class_by_id,
    get_classes_for_user,
    get_students,
    is_student_enrolled,
    remove_student,
    update_class,
)
from app.services.notification_service import create_notification

router = APIRouter(prefix="/classes", tags=["classes"])


async def _require_class_access(
    class_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> tuple[Any, Any]:
    """Dependency: returns (class, user) if teacher owns it or student is enrolled."""
    class_ = await get_class_by_id(class_id, db)
    if class_ is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found")
    if current_user.role == UserRole.teacher:
        if class_.teacher_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    elif current_user.role == UserRole.student:
        enrolled = await is_student_enrolled(class_id, current_user.id, db)
        if not enrolled:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    return class_, current_user


@router.post("", response_model=ClassRead, status_code=status.HTTP_201_CREATED)
async def create_class_endpoint(
    body: ClassCreate,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> ClassRead:
    class_ = await create_class(body, teacher, db)
    return ClassRead.model_validate(class_)


@router.get("", response_model=list[ClassRead])
async def list_classes(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ClassRead]:
    classes = await get_classes_for_user(current_user, db)
    return [ClassRead.model_validate(c) for c in classes]


@router.get("/{class_id}", response_model=ClassRead)
async def get_class(
    dep: tuple[Any, Any] = Depends(_require_class_access),
) -> ClassRead:
    class_, _ = dep
    return ClassRead.model_validate(class_)


@router.patch("/{class_id}", response_model=ClassRead)
async def patch_class(
    class_id: uuid.UUID,
    body: ClassUpdate,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> ClassRead:
    class_ = await get_class_by_id(class_id, db)
    if class_ is None or class_.teacher_id != teacher.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    updated = await update_class(class_, body, db)
    return ClassRead.model_validate(updated)


@router.delete("/{class_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_class(
    class_id: uuid.UUID,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> None:
    class_ = await get_class_by_id(class_id, db)
    if class_ is None or class_.teacher_id != teacher.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    await archive_class(class_, db)


@router.post("/{class_id}/enroll", status_code=status.HTTP_201_CREATED)
async def enroll(
    class_id: uuid.UUID,
    body: EnrollRequest,
    student: User = Depends(require_role("student")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    class_ = await get_class_by_id(class_id, db)
    if class_ is None or class_.is_archived:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found")
    await enroll_student(class_, student, body.class_password, db)
    # Notify teacher
    await create_notification(
        user_id=class_.teacher_id,
        type_=NotificationType.student_joined,
        message=f"{student.name} joined your class '{class_.name}'.",
        related_entity_id=class_.id,
        db=db,
    )
    return {"detail": "Enrolled successfully"}


@router.get("/{class_id}/students", response_model=list[UserRead])
async def list_students(
    class_id: uuid.UUID,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> list[UserRead]:
    class_ = await get_class_by_id(class_id, db)
    if class_ is None or class_.teacher_id != teacher.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    students = await get_students(class_, db)
    return [UserRead.model_validate(s) for s in students]


@router.delete("/{class_id}/students/{student_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_student_endpoint(
    class_id: uuid.UUID,
    student_id: uuid.UUID,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> None:
    class_ = await get_class_by_id(class_id, db)
    if class_ is None or class_.teacher_id != teacher.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    await remove_student(class_, student_id, db)


@router.patch("/{class_id}/leaderboard-settings", response_model=ClassRead)
async def update_leaderboard_settings(
    class_id: uuid.UUID,
    body: LeaderboardSettingsUpdate,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> ClassRead:
    class_ = await get_class_by_id(class_id, db)
    if class_ is None or class_.teacher_id != teacher.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    if body.anonymity_mode is not None:
        class_.anonymity_mode = body.anonymity_mode
        await db.commit()
        await db.refresh(class_)
    return ClassRead.model_validate(class_)


@router.get("/{class_id}/stats")
async def get_class_stats(
    class_id: uuid.UUID,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    class_ = await get_class_by_id(class_id, db)
    if class_ is None or class_.teacher_id != teacher.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)

    students = await get_students(class_, db)
    student_ids = {s.id for s in students}
    total_students = len(student_ids)

    problems_result = await db.execute(
        select(Problem).where(Problem.class_id == class_id)
    )
    problems = problems_result.scalars().all()

    problem_stats = []
    for problem in problems:
        # Students who have at least one done submission
        subs_result = await db.execute(
            select(Submission.student_id).where(
                and_(
                    Submission.problem_id == problem.id,
                    Submission.status == SubmissionStatus.done,
                    Submission.student_id.in_(student_ids),
                )
            ).distinct()
        )
        submitted = set(subs_result.scalars().all())

        # Students whose best submission has all test cases passing
        best_subs_result = await db.execute(
            select(Submission).where(
                and_(
                    Submission.problem_id == problem.id,
                    Submission.is_best == True,  # noqa: E712
                    Submission.status == SubmissionStatus.done,
                    Submission.student_id.in_(student_ids),
                )
            )
        )
        best_subs = best_subs_result.scalars().all()

        passed_count = 0
        for sub in best_subs:
            results_result = await db.execute(
                select(SubmissionResult).where(SubmissionResult.submission_id == sub.id)
            )
            results = results_result.scalars().all()
            if results and all(r.passed for r in results):
                passed_count += 1

        problem_stats.append({
            "problem_id": str(problem.id),
            "students_submitted": len(submitted),
            "students_passed": passed_count,
        })

    return {
        "total_students": total_students,
        "problem_stats": problem_stats,
    }


@router.get("/{class_id}/submission-counts")
async def get_submission_counts(
    class_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """Per-problem count of students who have submitted. Accessible to enrolled students."""
    class_ = await get_class_by_id(class_id, db)
    if class_ is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)

    if current_user.role == UserRole.student:
        enrolled = await is_student_enrolled(class_id, current_user.id, db)
        if not enrolled:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    elif current_user.role == UserRole.teacher:
        if class_.teacher_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)

    students = await get_students(class_, db)
    student_ids = {s.id for s in students}

    problems_result = await db.execute(
        select(Problem).where(Problem.class_id == class_id)
    )
    problems = problems_result.scalars().all()

    counts = {}
    for problem in problems:
        subs_result = await db.execute(
            select(Submission.student_id).where(
                and_(
                    Submission.problem_id == problem.id,
                    Submission.status == SubmissionStatus.done,
                    Submission.student_id.in_(student_ids),
                )
            ).distinct()
        )
        counts[str(problem.id)] = len(subs_result.scalars().all())

    return counts
