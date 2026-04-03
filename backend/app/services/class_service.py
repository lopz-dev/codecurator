import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.class_ import Class
from app.models.enrollment import Enrollment
from app.models.user import User, UserRole
from app.schemas.class_ import ClassCreate, ClassUpdate


async def create_class(data: ClassCreate, teacher: User, db: AsyncSession) -> Class:
    class_ = Class(
        teacher_id=teacher.id,
        name=data.name,
        description=data.description,
        class_password=data.class_password,
    )
    db.add(class_)
    await db.commit()
    await db.refresh(class_)
    return class_


async def get_class_by_id(class_id: uuid.UUID, db: AsyncSession) -> Class | None:
    result = await db.execute(select(Class).where(Class.id == class_id))
    return result.scalar_one_or_none()


async def get_classes_for_user(user: User, db: AsyncSession) -> list[Class]:
    if user.role == UserRole.teacher:
        result = await db.execute(
            select(Class).where(Class.teacher_id == user.id, Class.is_archived == False)  # noqa: E712
        )
    else:
        # Student: enrolled classes
        result = await db.execute(
            select(Class)
            .join(Enrollment, Enrollment.class_id == Class.id)
            .where(Enrollment.student_id == user.id, Class.is_archived == False)  # noqa: E712
        )
    return list(result.scalars().all())


async def update_class(class_: Class, data: ClassUpdate, db: AsyncSession) -> Class:
    if data.name is not None:
        class_.name = data.name
    if data.description is not None:
        class_.description = data.description
    if data.class_password is not None:
        class_.class_password = data.class_password
    if data.anonymity_mode is not None:
        class_.anonymity_mode = data.anonymity_mode
    await db.commit()
    await db.refresh(class_)
    return class_


async def archive_class(class_: Class, db: AsyncSession) -> Class:
    class_.is_archived = True
    await db.commit()
    await db.refresh(class_)
    return class_


async def enroll_student(
    class_: Class, student: User, class_password: str, db: AsyncSession
) -> Enrollment:
    if class_.class_password != class_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid class password")

    # Check already enrolled
    result = await db.execute(
        select(Enrollment).where(
            Enrollment.class_id == class_.id, Enrollment.student_id == student.id
        )
    )
    if result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Already enrolled")

    enrollment = Enrollment(class_id=class_.id, student_id=student.id)
    db.add(enrollment)
    await db.commit()
    await db.refresh(enrollment)
    return enrollment


async def remove_student(
    class_: Class, student_id: uuid.UUID, db: AsyncSession
) -> None:
    result = await db.execute(
        select(Enrollment).where(
            Enrollment.class_id == class_.id, Enrollment.student_id == student_id
        )
    )
    enrollment = result.scalar_one_or_none()
    if enrollment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not enrolled")
    await db.delete(enrollment)
    await db.commit()


async def get_students(class_: Class, db: AsyncSession) -> list[User]:
    result = await db.execute(
        select(User)
        .join(Enrollment, Enrollment.student_id == User.id)
        .where(Enrollment.class_id == class_.id)
        .order_by(Enrollment.enrolled_at)
    )
    return list(result.scalars().all())


async def is_student_enrolled(class_id: uuid.UUID, student_id: uuid.UUID, db: AsyncSession) -> bool:
    result = await db.execute(
        select(Enrollment).where(
            Enrollment.class_id == class_id, Enrollment.student_id == student_id
        )
    )
    return result.scalar_one_or_none() is not None
