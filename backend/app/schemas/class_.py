import uuid
from datetime import datetime

from pydantic import BaseModel

from app.schemas.user import UserRead


class ClassCreate(BaseModel):
    name: str
    description: str | None = None
    class_password: str


class ClassRead(BaseModel):
    id: uuid.UUID
    name: str
    description: str | None
    class_password: str
    is_archived: bool
    anonymity_mode: bool
    teacher_id: uuid.UUID
    created_at: datetime

    model_config = {"from_attributes": True}


class ClassUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    class_password: str | None = None
    anonymity_mode: bool | None = None


class EnrollRequest(BaseModel):
    class_password: str


class LeaderboardSettingsUpdate(BaseModel):
    anonymity_mode: bool | None = None
