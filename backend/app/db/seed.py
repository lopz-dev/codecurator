"""Run with: python -m app.db.seed"""
import asyncio

from sqlalchemy import select

from app.db.session import AsyncSessionLocal
from app.models.platform_config import PlatformConfig
from app.models.user import User, UserRole
from app.auth.security import hash_password


async def seed() -> None:
    async with AsyncSessionLocal() as db:
        # Check if already seeded
        result = await db.execute(select(User).where(User.email == "admin@codecurator.local"))
        if result.scalar_one_or_none():
            print("Already seeded.")
            return

        # Superadmin
        admin = User(
            name="Super Admin",
            email="admin@codecurator.local",
            password_hash=hash_password("admin123"),
            role=UserRole.superadmin,
        )
        # Teacher
        teacher = User(
            name="Jane Teacher",
            email="teacher@codecurator.local",
            password_hash=hash_password("teacher123"),
            role=UserRole.teacher,
        )
        # Student
        student = User(
            name="John Student",
            email="student@codecurator.local",
            password_hash=hash_password("student123"),
            role=UserRole.student,
        )

        db.add_all([admin, teacher, student])

        # Platform defaults
        db.add_all([
            PlatformConfig(key="default_memory_limit_mb", value="2048"),
            PlatformConfig(key="default_timeout_ms", value="10000"),
            PlatformConfig(key="deadline_reminder_hours", value="24"),
        ])

        await db.commit()
        print("Seeded: admin, teacher, student, platform config.")


if __name__ == "__main__":
    asyncio.run(seed())
