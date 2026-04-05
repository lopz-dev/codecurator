import uuid
from datetime import datetime

from pydantic import BaseModel

from app.models.submission import SubmissionStatus


class SubmissionCreate(BaseModel):
    language: str
    code: str


class SubmissionResultRead(BaseModel):
    id: uuid.UUID
    test_case_id: uuid.UUID
    passed: bool
    actual_output: str | None
    runtime_ms: int
    error_output: str | None
    # is_public will be annotated at the API layer

    model_config = {"from_attributes": True}


class SubmissionRead(BaseModel):
    id: uuid.UUID
    problem_id: uuid.UUID
    student_id: uuid.UUID
    student_name: str | None = None
    language: str
    code: str
    submitted_at: datetime
    status: SubmissionStatus
    is_best: bool
    test_case_version_id: uuid.UUID | None
    results: list[SubmissionResultRead] = []

    model_config = {"from_attributes": True}
