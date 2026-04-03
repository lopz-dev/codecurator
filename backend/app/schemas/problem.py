import uuid
from datetime import datetime

from pydantic import BaseModel


class ProblemCreate(BaseModel):
    title: str
    description: str
    constraints: str | None = None
    deadline: datetime | None = None
    timeout_ms: int = 10000
    memory_limit_mb: int = 2048
    allowed_languages: list[str] = ["python"]
    submission_limit: int | None = None
    leaderboard_visible_before_deadline: bool = True
    is_published: bool = False


class ProblemRead(BaseModel):
    id: uuid.UUID
    class_id: uuid.UUID
    title: str
    description: str
    constraints: str | None
    deadline: datetime | None
    timeout_ms: int
    memory_limit_mb: int
    allowed_languages: list[str]
    submission_limit: int | None
    leaderboard_visible_before_deadline: bool
    is_published: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class ProblemUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    constraints: str | None = None
    deadline: datetime | None = None
    timeout_ms: int | None = None
    memory_limit_mb: int | None = None
    allowed_languages: list[str] | None = None
    submission_limit: int | None = None
    leaderboard_visible_before_deadline: bool | None = None
    is_published: bool | None = None


class ProblemCopyRequest(BaseModel):
    target_class_id: uuid.UUID
    copy_test_cases: bool = False
