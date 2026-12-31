import asyncio
import importlib.util
import uuid
from pathlib import Path

from sqlalchemy import select, text

from app.db.session import AsyncSessionLocal, engine
from app.models.grade import Grade
from app.models.submission import Submission
from app.services.grading_service import compute_best_and_grade
from tests.conftest import Account, MakeUser
from tests.integration.helpers import (
    create_class,
    create_problem,
    create_version,
    finish_submission,
)

MIGRATION = (
    Path(__file__).resolve().parents[2] / "migrations/versions/c3f1a9d27b60_one_best_submission.py"
)


async def grade(problem_id: str, student: Account, loaded: uuid.UUID | None = None) -> None:
    async with AsyncSessionLocal() as db:
        # The runner grades in the session that already holds its submission. Keep a reference:
        # sessions forget rows that nothing else refers to.
        held = await db.get(Submission, loaded) if loaded else None
        await db.commit()
        await compute_best_and_grade(uuid.UUID(problem_id), student.id, db)
        del held


async def best_and_graded(problem_id: str, student: Account) -> tuple[list[uuid.UUID], uuid.UUID]:
    async with AsyncSessionLocal() as db:
        best = await db.scalars(
            select(Submission.id).where(
                Submission.problem_id == uuid.UUID(problem_id),
                Submission.student_id == student.id,
                Submission.is_best.is_(True),
            )
        )
        graded = await db.scalars(
            select(Grade.submission_id).where(
                Grade.problem_id == uuid.UUID(problem_id), Grade.student_id == student.id
            )
        )
        return list(best), graded.one()


async def test_new_version_replaces_the_old_best(make_user: MakeUser) -> None:
    teacher, student = await make_user("teacher"), await make_user("student")
    problem_id = await create_problem(teacher, await create_class(teacher, student))
    await finish_submission(problem_id, student, await create_version(teacher, problem_id))
    await grade(problem_id, student)
    newer = await finish_submission(problem_id, student, await create_version(teacher, problem_id))
    await grade(problem_id, student)

    assert await best_and_graded(problem_id, student) == ([newer], newer)
    leaderboard = await teacher.client.get(f"/problems/{problem_id}/leaderboard")
    assert leaderboard.status_code == 200


async def test_submissions_graded_together_leave_one_best(make_user: MakeUser) -> None:
    teacher, student = await make_user("teacher"), await make_user("student")
    problem_id = await create_problem(teacher, await create_class(teacher, student))
    version = await create_version(teacher, problem_id)
    ids = [
        await finish_submission(problem_id, student, version, runtime_ms=ms)
        for ms in (40, 30, 20, 10)
    ]

    await asyncio.gather(*[grade(problem_id, student, loaded=i) for i in ids])

    assert await best_and_graded(problem_id, student) == ([ids[-1]], ids[-1])


async def test_flag_set_by_another_session_is_cleared(make_user: MakeUser) -> None:
    teacher, student = await make_user("teacher"), await make_user("student")
    problem_id = await create_problem(teacher, await create_class(teacher, student))
    version = await create_version(teacher, problem_id)
    slow = await finish_submission(problem_id, student, version, runtime_ms=40)

    async with AsyncSessionLocal() as db:
        held = await db.get(Submission, slow)
        assert held and not held.is_best
        await db.commit()
        await grade(problem_id, student)  # Another session marks it best
        fast = await finish_submission(problem_id, student, version, runtime_ms=10)
        await compute_best_and_grade(uuid.UUID(problem_id), student.id, db)

    assert await best_and_graded(problem_id, student) == ([fast], fast)


async def test_migration_repairs_existing_duplicates(make_user: MakeUser) -> None:
    teacher, student = await make_user("teacher"), await make_user("student")
    problem_id = await create_problem(teacher, await create_class(teacher, student))
    version = await create_version(teacher, problem_id)
    graded = await finish_submission(problem_id, student, version, runtime_ms=10)
    await finish_submission(problem_id, student, version, runtime_ms=40)
    await grade(problem_id, student)

    spec = importlib.util.spec_from_file_location("one_best_submission", MIGRATION)
    assert spec and spec.loader
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)

    def rerun_on_duplicates(connection) -> None:  # type: ignore[no-untyped-def]
        from alembic.migration import MigrationContext
        from alembic.operations import Operations

        with Operations.context(MigrationContext.configure(connection)):
            migration.downgrade()
            connection.execute(
                text("UPDATE submissions SET is_best = true WHERE problem_id = :id"),
                {"id": uuid.UUID(problem_id)},
            )
            migration.upgrade()

    async with engine.begin() as connection:
        await connection.run_sync(rerun_on_duplicates)

    assert await best_and_graded(problem_id, student) == ([graded], graded)
