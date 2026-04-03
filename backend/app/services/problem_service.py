import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.problem import Problem
from app.models.test_case import TestCase, TestCaseVersion
from app.models.user import User, UserRole
from app.schemas.problem import ProblemCreate, ProblemCopyRequest, ProblemUpdate


async def create_problem(
    class_id: uuid.UUID, data: ProblemCreate, db: AsyncSession
) -> Problem:
    problem = Problem(
        class_id=class_id,
        title=data.title,
        description=data.description,
        constraints=data.constraints,
        deadline=data.deadline,
        timeout_ms=data.timeout_ms,
        memory_limit_mb=data.memory_limit_mb,
        allowed_languages=data.allowed_languages,
        submission_limit=data.submission_limit,
        leaderboard_visible_before_deadline=data.leaderboard_visible_before_deadline,
        is_published=data.is_published,
    )
    db.add(problem)
    await db.commit()
    await db.refresh(problem)
    return problem


async def get_problem_by_id(problem_id: uuid.UUID, db: AsyncSession) -> Problem | None:
    result = await db.execute(select(Problem).where(Problem.id == problem_id))
    return result.scalar_one_or_none()


async def get_problems_for_class(
    class_id: uuid.UUID, user: User, db: AsyncSession
) -> list[Problem]:
    query = select(Problem).where(Problem.class_id == class_id)
    if user.role == UserRole.student:
        query = query.where(Problem.is_published == True)  # noqa: E712
    result = await db.execute(query.order_by(Problem.created_at))
    return list(result.scalars().all())


async def update_problem(
    problem: Problem, data: ProblemUpdate, db: AsyncSession
) -> Problem:
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(problem, field, value)
    await db.commit()
    await db.refresh(problem)
    return problem


async def delete_problem(problem: Problem, db: AsyncSession) -> None:
    await db.delete(problem)
    await db.commit()


async def copy_problem(
    source: Problem,
    request: ProblemCopyRequest,
    db: AsyncSession,
) -> Problem:
    new_problem = Problem(
        class_id=request.target_class_id,
        title=source.title,
        description=source.description,
        constraints=source.constraints,
        deadline=source.deadline,
        timeout_ms=source.timeout_ms,
        memory_limit_mb=source.memory_limit_mb,
        allowed_languages=list(source.allowed_languages),
        submission_limit=source.submission_limit,
        leaderboard_visible_before_deadline=source.leaderboard_visible_before_deadline,
        is_published=False,  # Copy starts unpublished
    )
    db.add(new_problem)
    await db.flush()  # Get ID before adding test cases

    if request.copy_test_cases:
        # Load latest version's test cases
        result = await db.execute(
            select(TestCaseVersion)
            .where(TestCaseVersion.problem_id == source.id)
            .order_by(TestCaseVersion.version_number.desc())
            .options(selectinload(TestCaseVersion.test_cases))
            .limit(1)
        )
        latest = result.scalar_one_or_none()
        if latest and latest.test_cases:
            new_version = TestCaseVersion(problem_id=new_problem.id, version_number=1)
            db.add(new_version)
            await db.flush()
            for tc in latest.test_cases:
                db.add(
                    TestCase(
                        version_id=new_version.id,
                        input=tc.input,
                        expected_output=tc.expected_output,
                        is_public=tc.is_public,
                        order_index=tc.order_index,
                    )
                )

    await db.commit()
    await db.refresh(new_problem)
    return new_problem
