import enum
import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Index, Integer, String, Text, func, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, uuid_pk


class SubmissionStatus(str, enum.Enum):
    pending = "pending"
    running = "running"
    done = "done"
    error = "error"


class Submission(Base):
    __tablename__ = "submissions"
    __table_args__ = (
        Index(
            "uq_submissions_best",
            "student_id",
            "problem_id",
            unique=True,
            postgresql_where=text("is_best"),
        ),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    problem_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("problems.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    language: Mapped[str] = mapped_column(String(20), nullable=False)
    code: Mapped[str] = mapped_column(Text, nullable=False)
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    status: Mapped[SubmissionStatus] = mapped_column(
        Enum(SubmissionStatus), default=SubmissionStatus.pending, nullable=False, index=True
    )
    test_case_version_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("test_case_versions.id", ondelete="SET NULL"), nullable=True, index=True
    )
    is_best: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)

    problem: Mapped["Problem"] = relationship(back_populates="submissions")  # noqa: F821
    student: Mapped["User"] = relationship()  # noqa: F821
    test_case_version: Mapped["TestCaseVersion | None"] = relationship()  # noqa: F821
    results: Mapped[list["SubmissionResult"]] = relationship(
        back_populates="submission", cascade="all, delete-orphan"
    )
    grade: Mapped["Grade | None"] = relationship(  # noqa: F821
        back_populates="submission", uselist=False
    )


class SubmissionResult(Base):
    __tablename__ = "submission_results"

    id: Mapped[uuid.UUID] = uuid_pk()
    submission_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("submissions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    test_case_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("test_cases.id", ondelete="CASCADE"), nullable=False, index=True
    )
    passed: Mapped[bool] = mapped_column(Boolean, nullable=False)
    actual_output: Mapped[str | None] = mapped_column(Text, nullable=True)
    runtime_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error_output: Mapped[str | None] = mapped_column(Text, nullable=True)

    submission: Mapped["Submission"] = relationship(back_populates="results")
    test_case: Mapped["TestCase"] = relationship(back_populates="results")  # noqa: F821
