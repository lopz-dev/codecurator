import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.notification import Notification, NotificationType


async def create_notification(
    user_id: uuid.UUID,
    type_: NotificationType,
    message: str,
    db: AsyncSession,
    related_entity_id: uuid.UUID | None = None,
) -> Notification:
    notif = Notification(
        user_id=user_id,
        type=type_,
        message=message,
        related_entity_id=str(related_entity_id) if related_entity_id else None,
    )
    db.add(notif)
    await db.commit()
    await db.refresh(notif)
    return notif


async def notify_students_of_new_version(
    problem: "Problem",  # type: ignore[name-defined]  # noqa: F821
    version: "TestCaseVersion",  # type: ignore[name-defined]  # noqa: F821
    db: AsyncSession,
) -> None:
    from app.models.submission import Submission

    # Find students who have submitted to this problem
    result = await db.execute(
        select(Submission.student_id)
        .where(Submission.problem_id == problem.id)
        .distinct()
    )
    student_ids = result.scalars().all()

    for student_id in student_ids:
        await create_notification(
            user_id=student_id,
            type_=NotificationType.new_test_case_version,
            message=f"Test cases for '{problem.title}' have been updated (version {version.version_number}).",
            related_entity_id=problem.id,
            db=db,
        )


async def notify_submission_graded(
    student_id: uuid.UUID,
    problem_title: str,
    problem_id: uuid.UUID,
    submission_id: uuid.UUID,
    success: bool,
    db: AsyncSession,
) -> None:
    status_str = "completed" if success else "encountered an error"
    await create_notification(
        user_id=student_id,
        type_=NotificationType.submission_graded,
        message=f"Your submission for '{problem_title}' has {status_str}.",
        related_entity_id=submission_id,
        db=db,
    )


async def send_deadline_reminders(db: AsyncSession, lead_hours: int = 24) -> None:
    from app.models.enrollment import Enrollment
    from app.models.problem import Problem
    from app.models.submission import Submission, SubmissionStatus
    from sqlalchemy import and_, not_, exists

    cutoff = datetime.now(timezone.utc) + timedelta(hours=lead_hours)
    now = datetime.now(timezone.utc)

    # Problems with deadline in the next lead_hours window
    result = await db.execute(
        select(Problem).where(
            and_(
                Problem.deadline >= now,
                Problem.deadline <= cutoff,
                Problem.is_published == True,  # noqa: E712
            )
        )
    )
    problems = result.scalars().all()

    for problem in problems:
        # Students enrolled in the class
        enrolled = await db.execute(
            select(Enrollment.student_id).where(Enrollment.class_id == problem.class_id)
        )
        student_ids = enrolled.scalars().all()

        for student_id in student_ids:
            # Skip if student already has a passing submission
            passing = await db.execute(
                select(Submission).where(
                    and_(
                        Submission.problem_id == problem.id,
                        Submission.student_id == student_id,
                        Submission.is_best == True,  # noqa: E712
                        Submission.status == SubmissionStatus.done,
                    )
                )
            )
            if passing.scalar_one_or_none():
                continue

            # Check we haven't sent this reminder already (simple: skip if recent notif exists)
            existing = await db.execute(
                select(Notification).where(
                    and_(
                        Notification.user_id == student_id,
                        Notification.type == NotificationType.deadline_approaching,
                        Notification.related_entity_id == str(problem.id),
                        Notification.created_at >= datetime.now(timezone.utc) - timedelta(hours=lead_hours + 1),
                    )
                )
            )
            if existing.scalar_one_or_none():
                continue

            await create_notification(
                user_id=student_id,
                type_=NotificationType.deadline_approaching,
                message=f"Deadline for '{problem.title}' is approaching in {lead_hours} hours!",
                related_entity_id=problem.id,
                db=db,
            )
