import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.locks import lock_student_problem
from app.models.problem import Problem
from app.models.submission import Submission, SubmissionResult, SubmissionStatus
from app.models.user import User, UserRole
from app.schemas.submission import SubmissionCreate, SubmissionRead
from app.services.test_case_service import get_latest_version


class SubmissionLimitReachedError(Exception):
    """The student has used every submission the problem allows."""


async def create_submission(
    problem: Problem, student_id: uuid.UUID, data: SubmissionCreate, db: AsyncSession
) -> Submission:
    if problem.submission_limit is not None:
        # Hold the lock until commit, so simultaneous requests can't all see the same count.
        await lock_student_problem(student_id, problem.id, db)
        count = await db.scalar(
            select(func.count())
            .select_from(Submission)
            .where(Submission.problem_id == problem.id, Submission.student_id == student_id)
        )
        if (count or 0) >= problem.submission_limit:
            raise SubmissionLimitReachedError

    latest_version = await get_latest_version(problem.id, db)
    submission = Submission(
        problem_id=problem.id,
        student_id=student_id,
        language=data.language,
        code=data.code,
        status=SubmissionStatus.pending,
        test_case_version_id=latest_version.id if latest_version else None,
    )
    db.add(submission)
    await db.commit()

    result = await db.execute(
        select(Submission)
        .where(Submission.id == submission.id)
        .options(selectinload(Submission.results).selectinload(SubmissionResult.test_case))
    )
    return result.scalar_one()


def read_submission_as(viewer: User, submission: Submission) -> SubmissionRead:
    """
    Build the response for a viewer. Students get only pass/fail for hidden test cases:
    a program can echo its input, so its output would reveal the hidden data.

    Needs `results` and each result's `test_case` to be loaded already.
    """
    data = SubmissionRead.model_validate(submission)
    if viewer.role == UserRole.student:
        public_ids = {r.id for r in submission.results if r.test_case.is_public}
        for result in data.results:
            if result.id not in public_ids:
                result.actual_output = None
    return data
