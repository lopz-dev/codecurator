import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import require_role
from app.auth.middleware import get_current_user
from app.db.session import get_db
from app.models.user import User, UserRole
from app.schemas.problem import ProblemCopyRequest, ProblemCreate, ProblemRead, ProblemUpdate
from app.services.class_service import get_class_by_id, is_student_enrolled
from app.services.problem_service import (
    copy_problem,
    create_problem,
    delete_problem,
    get_problem_by_id,
    get_problems_for_class,
    update_problem,
)

router = APIRouter(tags=["problems"])


@router.post(
    "/classes/{class_id}/problems",
    response_model=ProblemRead,
    status_code=status.HTTP_201_CREATED,
)
async def create_problem_endpoint(
    class_id: uuid.UUID,
    body: ProblemCreate,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> ProblemRead:
    class_ = await get_class_by_id(class_id, db)
    if class_ is None or class_.teacher_id != teacher.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found")
    problem = await create_problem(class_id, body, db)
    return ProblemRead.model_validate(problem)


@router.get("/classes/{class_id}/problems", response_model=list[ProblemRead])
async def list_problems(
    class_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ProblemRead]:
    class_ = await get_class_by_id(class_id, db)
    if class_ is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    # Access check
    if current_user.role == UserRole.teacher:
        if class_.teacher_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    elif current_user.role == UserRole.student:
        enrolled = await is_student_enrolled(class_id, current_user.id, db)
        if not enrolled:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    problems = await get_problems_for_class(class_id, current_user, db)
    return [ProblemRead.model_validate(p) for p in problems]


@router.get("/problems/{problem_id}", response_model=ProblemRead)
async def get_problem(
    problem_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProblemRead:
    problem = await get_problem_by_id(problem_id, db)
    if problem is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    # Students can only see published problems they have class access to
    if current_user.role == UserRole.student:
        if not problem.is_published:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
        enrolled = await is_student_enrolled(problem.class_id, current_user.id, db)
        if not enrolled:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    elif current_user.role == UserRole.teacher:
        class_ = await get_class_by_id(problem.class_id, db)
        if class_ is None or class_.teacher_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    return ProblemRead.model_validate(problem)


@router.patch("/problems/{problem_id}", response_model=ProblemRead)
async def patch_problem(
    problem_id: uuid.UUID,
    body: ProblemUpdate,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> ProblemRead:
    problem = await get_problem_by_id(problem_id, db)
    if problem is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    class_ = await get_class_by_id(problem.class_id, db)
    if class_ is None or class_.teacher_id != teacher.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    updated = await update_problem(problem, body, db)
    return ProblemRead.model_validate(updated)


@router.delete("/problems/{problem_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_problem_endpoint(
    problem_id: uuid.UUID,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> None:
    problem = await get_problem_by_id(problem_id, db)
    if problem is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    class_ = await get_class_by_id(problem.class_id, db)
    if class_ is None or class_.teacher_id != teacher.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    await delete_problem(problem, db)


@router.post("/problems/{problem_id}/copy", response_model=ProblemRead, status_code=status.HTTP_201_CREATED)
async def copy_problem_endpoint(
    problem_id: uuid.UUID,
    body: ProblemCopyRequest,
    teacher: User = Depends(require_role("teacher", "superadmin")),
    db: AsyncSession = Depends(get_db),
) -> ProblemRead:
    problem = await get_problem_by_id(problem_id, db)
    if problem is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    # Teachers can only copy their own problems, into their own classes
    if teacher.role != UserRole.superadmin:
        source_class = await get_class_by_id(problem.class_id, db)
        if source_class is None or source_class.teacher_id != teacher.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    target_class = await get_class_by_id(body.target_class_id, db)
    if target_class is None or target_class.teacher_id != teacher.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Target class not found or not yours")
    new_problem = await copy_problem(problem, body, db)
    return ProblemRead.model_validate(new_problem)
