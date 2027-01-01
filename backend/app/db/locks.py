"""Transaction-scoped database locks."""
import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession


async def lock_student_problem(
    student_id: uuid.UUID, problem_id: uuid.UUID, db: AsyncSession
) -> None:
    """
    Serialize work on one student's submissions to one problem.

    Waits for any other transaction holding the same lock. PostgreSQL releases it
    automatically when the current transaction commits or rolls back.
    """
    key = f"student-problem:{student_id}:{problem_id}"
    await db.execute(select(func.pg_advisory_xact_lock(func.hashtextextended(key, 0))))
