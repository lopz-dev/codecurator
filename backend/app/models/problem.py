import enum
import uuid
from datetime import datetime

from sqlalchemy import ARRAY, Boolean, DateTime, Enum, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, uuid_pk


class Language(str, enum.Enum):
    python = "python"
    c = "c"
    cpp = "cpp"
    java = "java"


class Problem(Base):
    __tablename__ = "problems"

    id: Mapped[uuid.UUID] = uuid_pk()
    class_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("classes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    constraints: Mapped[str | None] = mapped_column(Text, nullable=True)
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    timeout_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=10000)
    memory_limit_mb: Mapped[int] = mapped_column(Integer, nullable=False, default=2048)
    allowed_languages: Mapped[list[str]] = mapped_column(
        ARRAY(String), nullable=False, default=list
    )
    submission_limit: Mapped[int | None] = mapped_column(Integer, nullable=True)
    leaderboard_visible_before_deadline: Mapped[bool] = mapped_column(
        Boolean, default=True, nullable=False
    )
    is_published: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    class_: Mapped["Class"] = relationship(back_populates="problems")  # noqa: F821
    test_case_versions: Mapped[list["TestCaseVersion"]] = relationship(  # noqa: F821
        back_populates="problem", cascade="all, delete-orphan", order_by="TestCaseVersion.version_number"
    )
    submissions: Mapped[list["Submission"]] = relationship(  # noqa: F821
        back_populates="problem", cascade="all, delete-orphan"
    )
    grades: Mapped[list["Grade"]] = relationship(  # noqa: F821
        back_populates="problem", cascade="all, delete-orphan"
    )
