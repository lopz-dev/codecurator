import uuid

from pydantic import BaseModel


class LeaderboardEntry(BaseModel):
    rank: int
    student_id: uuid.UUID
    display_name: str
    problems_solved: int
    total_runtime_ms: int
    final_score: float


class ProblemLeaderboardEntry(BaseModel):
    rank: int
    student_id: uuid.UUID
    display_name: str
    tests_passed: int
    total_tests: int
    best_runtime_ms: int
    score: float
    status: str  # "passed" | "partial" | "failed" | "no_submission"
