"""Grading: best submission selection + late penalty + grade upsert."""
import uuid
from datetime import datetime

from sqlalchemy import and_, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.locks import lock_student_problem
from app.models.grade import Grade
from app.models.submission import Submission, SubmissionStatus


def _count_weekdays(start: datetime, end: datetime) -> int:
    """Count weekdays (Mon–Fri) between two datetimes, exclusive of start day."""
    if end <= start:
        return 0
    d = start.date()
    count = 0
    while d < end.date():
        d += __import__("datetime").timedelta(days=1)
        if d.weekday() < 5:  # Mon=0 … Fri=4
            count += 1
    return count


async def compute_best_and_grade(
    problem_id: uuid.UUID,
    student_id: uuid.UUID,
    db: AsyncSession,
) -> None:
    from app.models.problem import Problem
    from app.services.test_case_service import get_latest_version

    # Two submissions can finish together; grade them one at a time
    await lock_student_problem(student_id, problem_id, db)

    # Load problem
    prob_result = await db.execute(select(Problem).where(Problem.id == problem_id))
    problem = prob_result.scalar_one_or_none()
    if problem is None:
        return

    latest_version = await get_latest_version(problem_id, db)
    if latest_version is None:
        return

    total_test_cases = len(latest_version.test_cases)
    if total_test_cases == 0:
        return

    # Fetch all done submissions for this student+problem on the latest version
    subs_result = await db.execute(
        select(Submission)
        .where(
            and_(
                Submission.problem_id == problem_id,
                Submission.student_id == student_id,
                Submission.status == SubmissionStatus.done,
                Submission.test_case_version_id == latest_version.id,
            )
        )
        .options(selectinload(Submission.results))
        # Another run may have changed rows this session already holds
        .execution_options(populate_existing=True)
    )
    submissions = list(subs_result.scalars().all())

    if not submissions:
        return

    # Annotate each submission with pass_count and total_runtime
    def _stats(sub: Submission) -> tuple[int, int]:
        passed = sum(1 for r in sub.results if r.passed)
        runtime = sum(r.runtime_ms for r in sub.results)
        return passed, runtime

    fully_passing = [s for s in submissions if _stats(s)[0] == total_test_cases]

    if fully_passing:
        # Best = min total runtime
        best = min(fully_passing, key=lambda s: _stats(s)[1])
    else:
        # Best = max passed test cases; tie-break by earliest submission
        best = max(submissions, key=lambda s: (_stats(s)[0], -s.submitted_at.timestamp()))

    # Move the is_best flag. Clear every other submission first, including those on older
    # test case versions: the uq_submissions_best index allows only one per student and problem.
    await db.execute(
        update(Submission)
        .where(
            Submission.problem_id == problem_id,
            Submission.student_id == student_id,
            Submission.id != best.id,
            Submission.is_best.is_(True),
        )
        .values(is_best=False)
    )
    best.is_best = True
    await db.flush()

    # Compute score
    pass_count, total_runtime = _stats(best)
    raw_score = (pass_count / total_test_cases) * 100.0

    # Late penalty
    late_penalty = 0.0
    if problem.deadline and best.submitted_at > problem.deadline:
        late_penalty = float(_count_weekdays(problem.deadline, best.submitted_at))

    final_score = max(0.0, raw_score - late_penalty)

    # Upsert Grade
    existing_result = await db.execute(
        select(Grade).where(
            and_(Grade.student_id == student_id, Grade.problem_id == problem_id)
        )
    )
    grade = existing_result.scalar_one_or_none()

    if grade is None:
        grade = Grade(
            submission_id=best.id,
            student_id=student_id,
            problem_id=problem_id,
            raw_score=raw_score,
            late_penalty=late_penalty,
            final_score=final_score,
        )
        db.add(grade)
    else:
        grade.submission_id = best.id
        grade.raw_score = raw_score
        grade.late_penalty = late_penalty
        grade.final_score = final_score

    await db.commit()
