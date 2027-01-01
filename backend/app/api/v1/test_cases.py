import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import require_role
from app.auth.middleware import get_current_user
from app.db.session import get_db
from app.models.test_case import TestCase
from app.models.user import User, UserRole
from app.schemas.test_case import (
    CreateVersionRequest,
    TestCasePublicRead,
    TestCaseRead,
    TestCaseUpdate,
    TestCaseVersionRead,
)
from app.services.class_service import get_class_by_id, is_student_enrolled
from app.services.notification_service import notify_students_of_new_version
from app.services.problem_service import get_problem_by_id
from app.services.test_case_service import (
    create_version_with_cases,
    delete_test_case,
    duplicate_version,
    get_all_versions,
    get_latest_version,
    get_test_case_by_id,
    get_test_case_teacher_id,
    get_version_by_id,
    update_test_case,
)

router = APIRouter(tags=["test_cases"])


async def _require_test_case_owner(tc: TestCase, teacher: User, db: AsyncSession) -> None:
    if teacher.role == UserRole.superadmin:
        return
    if await get_test_case_teacher_id(tc, db) != teacher.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)


@router.get("/problems/{problem_id}/test-cases")
async def list_test_cases(
    problem_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[TestCaseVersionRead] | list[TestCasePublicRead]:
    problem = await get_problem_by_id(problem_id, db)
    if problem is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)

    if current_user.role == UserRole.teacher:
        class_ = await get_class_by_id(problem.class_id, db)
        if class_ is None or class_.teacher_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
        versions = await get_all_versions(problem_id, db)
        return [TestCaseVersionRead.model_validate(v) for v in versions]
    else:
        enrolled = await is_student_enrolled(problem.class_id, current_user.id, db)
        if not enrolled:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
        latest = await get_latest_version(problem_id, db)
        if latest is None:
            return []
        return [
            TestCasePublicRead(
                id=tc.id,
                input=tc.input if tc.is_public else None,
                is_public=tc.is_public,
                order_index=tc.order_index,
                expected_output=tc.expected_output if tc.is_public else None,
            )
            for tc in latest.test_cases
        ]


@router.post(
    "/problems/{problem_id}/test-case-versions",
    response_model=TestCaseVersionRead,
    status_code=status.HTTP_201_CREATED,
)
async def create_version(
    problem_id: uuid.UUID,
    body: CreateVersionRequest,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> TestCaseVersionRead:
    problem = await get_problem_by_id(problem_id, db)
    if problem is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    class_ = await get_class_by_id(problem.class_id, db)
    if class_ is None or class_.teacher_id != teacher.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)

    version = await create_version_with_cases(problem_id, body.test_cases, db)

    # Notify students who have submitted to this problem
    await notify_students_of_new_version(problem, version, db)

    return TestCaseVersionRead.model_validate(version)


@router.post(
    "/problems/{problem_id}/test-case-versions/{version_id}/activate",
    response_model=TestCaseVersionRead,
    status_code=status.HTTP_201_CREATED,
)
async def activate_version(
    problem_id: uuid.UUID,
    version_id: uuid.UUID,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> TestCaseVersionRead:
    problem = await get_problem_by_id(problem_id, db)
    if problem is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    class_ = await get_class_by_id(problem.class_id, db)
    if class_ is None or class_.teacher_id != teacher.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)

    source = await get_version_by_id(version_id, db)
    if source is None or source.problem_id != problem_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)

    new_version = await duplicate_version(source, db)
    return TestCaseVersionRead.model_validate(new_version)


@router.patch("/test-cases/{tc_id}", response_model=TestCaseRead)
async def update_test_case_endpoint(
    tc_id: uuid.UUID,
    body: TestCaseUpdate,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> TestCaseRead:
    tc = await get_test_case_by_id(tc_id, db)
    if tc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    await _require_test_case_owner(tc, teacher, db)
    updated = await update_test_case(tc, body, db)
    return TestCaseRead.model_validate(updated)


@router.delete("/test-cases/{tc_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_test_case_endpoint(
    tc_id: uuid.UUID,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> None:
    tc = await get_test_case_by_id(tc_id, db)
    if tc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    await _require_test_case_owner(tc, teacher, db)
    await delete_test_case(tc, db)
