import uuid

from pydantic import BaseModel


class LeaderboardEntry(BaseModel):
    rank: int
    student_id: uuid.UUID
    display_name: str
    problems_solved: int
    total_runtime_ms: int
    final_score: float
