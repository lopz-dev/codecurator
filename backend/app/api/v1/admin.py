import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import require_role
from app.db.session import get_db
from app.models.class_ import Class
from app.models.enrollment import Enrollment
from app.models.platform_config import PlatformConfig
from app.models.problem import Problem
from app.models.submission import Submission
from app.models.user import User, UserRole
from app.schemas.class_ import ClassRead
from app.schemas.problem import ProblemRead, ProblemUpdate
from app.schemas.user import UserCreate, UserRead, UserUpdate
from app.services.user_service import (
    create_user,
    get_user_by_id,
    list_users,
    set_user_active,
    set_user_role,
    update_user,
)

router = APIRouter(prefix="/admin", tags=["admin"])

AdminUser = Depends(require_role("superadmin"))


# ── Dashboard Stats ────────────────────────────────────────────────────────

@router.get("/stats")
async def admin_stats(
    _: User = AdminUser,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    # User counts by role
    users_result = await db.execute(select(User.role, func.count()).group_by(User.role))
    users_by_role = {row[0].value: row[1] for row in users_result.all()}

    active_result = await db.execute(select(func.count()).where(User.is_active == True))  # noqa: E712
    inactive_result = await db.execute(select(func.count()).where(User.is_active == False))  # noqa: E712

    # Class counts
    classes_result = await db.execute(select(func.count()).select_from(Class))
    archived_result = await db.execute(select(func.count()).where(Class.is_archived == True))  # noqa: E712

    # Problem counts
    problems_result = await db.execute(select(func.count()).select_from(Problem))
    published_result = await db.execute(select(func.count()).where(Problem.is_published == True))  # noqa: E712

    # Submission counts by status
    subs_result = await db.execute(select(Submission.status, func.count()).group_by(Submission.status))
    subs_by_status = {row[0].value: row[1] for row in subs_result.all()}
    total_submissions = sum(subs_by_status.values())

    # Enrollment count
    enrollments_result = await db.execute(select(func.count()).select_from(Enrollment))

    return {
        "users": {
            "total": sum(users_by_role.values()),
            "by_role": users_by_role,
            "active": active_result.scalar(),
            "inactive": inactive_result.scalar(),
        },
        "classes": {
            "total": classes_result.scalar(),
            "archived": archived_result.scalar(),
        },
        "problems": {
            "total": problems_result.scalar(),
            "published": published_result.scalar(),
        },
        "submissions": {
            "total": total_submissions,
            "by_status": subs_by_status,
        },
        "enrollments": enrollments_result.scalar(),
    }


# ── Users ──────────────────────────────────────────────────────────────────

@router.get("/users", response_model=list[UserRead])
async def admin_list_users(
    _: User = AdminUser,
    db: AsyncSession = Depends(get_db),
) -> list[UserRead]:
    users = await list_users(db)
    return [UserRead.model_validate(u) for u in users]


@router.post("/users", response_model=UserRead, status_code=status.HTTP_201_CREATED)
async def admin_create_user(
    body: UserCreate,
    _: User = AdminUser,
    db: AsyncSession = Depends(get_db),
) -> UserRead:
    user = await create_user(body, db)
    return UserRead.model_validate(user)


@router.get("/users/{user_id}", response_model=UserRead)
async def admin_get_user(
    user_id: uuid.UUID,
    _: User = AdminUser,
    db: AsyncSession = Depends(get_db),
) -> UserRead:
    user = await get_user_by_id(user_id, db)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    return UserRead.model_validate(user)


@router.patch("/users/{user_id}", response_model=UserRead)
async def admin_update_user(
    user_id: uuid.UUID,
    body: UserUpdate,
    _: User = AdminUser,
    db: AsyncSession = Depends(get_db),
) -> UserRead:
    user = await get_user_by_id(user_id, db)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    updated = await update_user(user, body, db)
    return UserRead.model_validate(updated)


class AdminUserPatch(UserUpdate):
    role: UserRole | None = None
    is_active: bool | None = None


@router.patch("/users/{user_id}/role", response_model=UserRead)
async def admin_change_role(
    user_id: uuid.UUID,
    role: UserRole,
    _: User = AdminUser,
    db: AsyncSession = Depends(get_db),
) -> UserRead:
    user = await get_user_by_id(user_id, db)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    updated = await set_user_role(user, role, db)
    return UserRead.model_validate(updated)


@router.patch("/users/{user_id}/deactivate", response_model=UserRead)
async def admin_deactivate_user(
    user_id: uuid.UUID,
    _: User = AdminUser,
    db: AsyncSession = Depends(get_db),
) -> UserRead:
    user = await get_user_by_id(user_id, db)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    updated = await set_user_active(user, False, db)
    return UserRead.model_validate(updated)


# ── Classes ─────────────────────────────────────────────────────────────────

@router.get("/classes", response_model=list[ClassRead])
async def admin_list_classes(
    _: User = AdminUser,
    db: AsyncSession = Depends(get_db),
) -> list[ClassRead]:
    result = await db.execute(select(Class).order_by(Class.created_at.desc()))
    classes = result.scalars().all()
    return [ClassRead.model_validate(c) for c in classes]


@router.delete("/classes/{class_id}", status_code=status.HTTP_204_NO_CONTENT)
async def admin_delete_class(
    class_id: uuid.UUID,
    _: User = AdminUser,
    db: AsyncSession = Depends(get_db),
) -> None:
    result = await db.execute(select(Class).where(Class.id == class_id))
    class_ = result.scalar_one_or_none()
    if class_ is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    await db.delete(class_)
    await db.commit()


# ── Problems ─────────────────────────────────────────────────────────────────

@router.get("/problems", response_model=list[ProblemRead])
async def admin_list_problems(
    _: User = AdminUser,
    db: AsyncSession = Depends(get_db),
) -> list[ProblemRead]:
    result = await db.execute(select(Problem).order_by(Problem.created_at.desc()))
    problems = result.scalars().all()
    return [ProblemRead.model_validate(p) for p in problems]


@router.patch("/problems/{problem_id}", response_model=ProblemRead)
async def admin_update_problem(
    problem_id: uuid.UUID,
    body: ProblemUpdate,
    _: User = AdminUser,
    db: AsyncSession = Depends(get_db),
) -> ProblemRead:
    result = await db.execute(select(Problem).where(Problem.id == problem_id))
    problem = result.scalar_one_or_none()
    if problem is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    from app.services.problem_service import update_problem
    updated = await update_problem(problem, body, db)
    return ProblemRead.model_validate(updated)


# ── Platform Config ───────────────────────────────────────────────────────────

@router.get("/config")
async def admin_get_config(
    _: User = AdminUser,
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    result = await db.execute(select(PlatformConfig))
    configs = result.scalars().all()
    return {c.key: c.value for c in configs}


@router.put("/config/{key}")
async def admin_set_config(
    key: str,
    value: str,
    _: User = AdminUser,
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    result = await db.execute(select(PlatformConfig).where(PlatformConfig.key == key))
    config = result.scalar_one_or_none()
    if config is None:
        db.add(PlatformConfig(key=key, value=value))
    else:
        config.value = value
    await db.commit()
    return {"key": key, "value": value}
