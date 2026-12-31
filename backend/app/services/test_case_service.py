import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.class_ import Class
from app.models.problem import Problem
from app.models.test_case import TestCase, TestCaseVersion
from app.schemas.test_case import TestCaseCreate, TestCaseUpdate


async def get_latest_version(
    problem_id: uuid.UUID, db: AsyncSession
) -> TestCaseVersion | None:
    result = await db.execute(
        select(TestCaseVersion)
        .where(TestCaseVersion.problem_id == problem_id)
        .options(selectinload(TestCaseVersion.test_cases))
        .order_by(TestCaseVersion.version_number.desc())
        .limit(1)
    )
    return result.scalar_one_or_none()


async def get_all_versions(
    problem_id: uuid.UUID, db: AsyncSession
) -> list[TestCaseVersion]:
    result = await db.execute(
        select(TestCaseVersion)
        .where(TestCaseVersion.problem_id == problem_id)
        .options(selectinload(TestCaseVersion.test_cases))
        .order_by(TestCaseVersion.version_number)
    )
    return list(result.scalars().all())


async def create_version_with_cases(
    problem_id: uuid.UUID,
    cases: list[TestCaseCreate],
    db: AsyncSession,
) -> TestCaseVersion:
    # Get next version number
    result = await db.execute(
        select(func.max(TestCaseVersion.version_number)).where(
            TestCaseVersion.problem_id == problem_id
        )
    )
    max_version = result.scalar() or 0
    next_version = max_version + 1

    version = TestCaseVersion(problem_id=problem_id, version_number=next_version)
    db.add(version)
    await db.flush()

    for i, case_data in enumerate(cases):
        tc = TestCase(
            version_id=version.id,
            input=case_data.input,
            expected_output=case_data.expected_output,
            is_public=case_data.is_public,
            order_index=case_data.order_index if case_data.order_index != 0 else i,
        )
        db.add(tc)

    await db.commit()
    await db.refresh(version)

    # Load test cases
    result2 = await db.execute(
        select(TestCaseVersion)
        .where(TestCaseVersion.id == version.id)
        .options(selectinload(TestCaseVersion.test_cases))
    )
    return result2.scalar_one()


async def get_version_by_id(
    version_id: uuid.UUID, db: AsyncSession
) -> TestCaseVersion | None:
    result = await db.execute(
        select(TestCaseVersion)
        .where(TestCaseVersion.id == version_id)
        .options(selectinload(TestCaseVersion.test_cases))
    )
    return result.scalar_one_or_none()


async def duplicate_version(
    source: TestCaseVersion, db: AsyncSession
) -> TestCaseVersion:
    """Create a new version that is a copy of source, making it the latest."""
    result = await db.execute(
        select(func.max(TestCaseVersion.version_number)).where(
            TestCaseVersion.problem_id == source.problem_id
        )
    )
    next_version = (result.scalar() or 0) + 1

    new_ver = TestCaseVersion(problem_id=source.problem_id, version_number=next_version)
    db.add(new_ver)
    await db.flush()

    for tc in source.test_cases:
        db.add(TestCase(
            version_id=new_ver.id,
            input=tc.input,
            expected_output=tc.expected_output,
            is_public=tc.is_public,
            order_index=tc.order_index,
        ))

    await db.commit()

    result2 = await db.execute(
        select(TestCaseVersion)
        .where(TestCaseVersion.id == new_ver.id)
        .options(selectinload(TestCaseVersion.test_cases))
    )
    return result2.scalar_one()


async def get_test_case_by_id(tc_id: uuid.UUID, db: AsyncSession) -> TestCase | None:
    result = await db.execute(select(TestCase).where(TestCase.id == tc_id))
    return result.scalar_one_or_none()


async def get_test_case_teacher_id(tc: TestCase, db: AsyncSession) -> uuid.UUID | None:
    """Return the teacher who owns the class this test case belongs to."""
    result = await db.execute(
        select(Class.teacher_id)
        .join(Problem, Problem.class_id == Class.id)
        .join(TestCaseVersion, TestCaseVersion.problem_id == Problem.id)
        .where(TestCaseVersion.id == tc.version_id)
    )
    return result.scalar_one_or_none()


async def update_test_case(
    tc: TestCase, data: TestCaseUpdate, db: AsyncSession
) -> TestCase:
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(tc, field, value)
    await db.commit()
    await db.refresh(tc)
    return tc


async def delete_test_case(tc: TestCase, db: AsyncSession) -> None:
    await db.delete(tc)
    await db.commit()
