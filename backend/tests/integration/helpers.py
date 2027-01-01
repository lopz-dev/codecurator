import uuid
from typing import Any

from app.db.session import AsyncSessionLocal
from app.models.submission import Submission, SubmissionResult, SubmissionStatus
from tests.conftest import Account

# One public case and one hidden case
CASES = [
    {"input": "public-in", "expected_output": "public-out", "is_public": True},
    {"input": "hidden-in", "expected_output": "hidden-out", "is_public": False},
]


async def create_class(teacher: Account, *students: Account) -> str:
    response = await teacher.client.post("/classes", json={"name": "C", "class_password": "pw"})
    assert response.status_code == 201, response.text
    class_id: str = response.json()["id"]
    for student in students:
        response = await student.client.post(
            f"/classes/{class_id}/enroll", json={"class_password": "pw"}
        )
        assert response.status_code == 201, response.text
    return class_id


async def create_problem(teacher: Account, class_id: str, **fields: Any) -> str:
    response = await teacher.client.post(
        f"/classes/{class_id}/problems",
        json={"title": "P", "description": "d", "is_published": True, **fields},
    )
    assert response.status_code == 201, response.text
    problem_id: str = response.json()["id"]
    return problem_id


async def create_version(teacher: Account, problem_id: str) -> dict[str, Any]:
    response = await teacher.client.post(
        f"/problems/{problem_id}/test-case-versions", json={"test_cases": CASES}
    )
    assert response.status_code == 201, response.text
    version: dict[str, Any] = response.json()
    return version


async def finish_submission(
    problem_id: str, student: Account, version: dict[str, Any], runtime_ms: int = 5
) -> uuid.UUID:
    """Store a finished, fully passing submission, as the runner does before grading."""
    async with AsyncSessionLocal() as db:
        submission = Submission(
            problem_id=uuid.UUID(problem_id),
            student_id=student.id,
            language="python",
            code="print(input())",
            status=SubmissionStatus.done,
            test_case_version_id=uuid.UUID(version["id"]),
        )
        db.add(submission)
        await db.flush()
        for case in version["test_cases"]:
            db.add(
                SubmissionResult(
                    submission_id=submission.id,
                    test_case_id=uuid.UUID(case["id"]),
                    passed=True,
                    actual_output=f"output for {case['input']}",
                    runtime_ms=runtime_ms,
                )
            )
        await db.commit()
        return submission.id
