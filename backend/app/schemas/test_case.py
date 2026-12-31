import uuid
from datetime import datetime

from pydantic import BaseModel


class TestCaseCreate(BaseModel):
    input: str = ""
    expected_output: str
    is_public: bool = False
    order_index: int = 0


class TestCaseRead(BaseModel):
    id: uuid.UUID
    version_id: uuid.UUID
    input: str
    expected_output: str
    is_public: bool
    order_index: int

    model_config = {"from_attributes": True}


class TestCasePublicRead(BaseModel):
    """Student-facing: omits input and expected_output for hidden cases."""
    id: uuid.UUID
    input: str | None = None  # only populated for public cases
    is_public: bool
    order_index: int
    expected_output: str | None = None  # only populated for public cases

    model_config = {"from_attributes": True}


class TestCaseUpdate(BaseModel):
    input: str | None = None
    expected_output: str | None = None
    is_public: bool | None = None
    order_index: int | None = None


class TestCaseVersionRead(BaseModel):
    id: uuid.UUID
    problem_id: uuid.UUID
    version_number: int
    created_at: datetime
    test_cases: list[TestCaseRead]

    model_config = {"from_attributes": True}


class CreateVersionRequest(BaseModel):
    test_cases: list[TestCaseCreate]
