import pytest

from tests.conftest import MakeUser
from tests.integration.helpers import (
    create_class,
    create_problem,
    create_version,
    finish_submission,
)


async def test_teacher_cannot_change_another_teachers_test_case(make_user: MakeUser) -> None:
    owner, other = await make_user("teacher"), await make_user("teacher")
    problem_id = await create_problem(owner, await create_class(owner))
    case_id = (await create_version(owner, problem_id))["test_cases"][0]["id"]

    patched = await other.client.patch(f"/test-cases/{case_id}", json={"expected_output": "x"})
    deleted = await other.client.delete(f"/test-cases/{case_id}")

    assert (patched.status_code, deleted.status_code) == (403, 403)
    versions = (await owner.client.get(f"/problems/{problem_id}/test-cases")).json()
    assert versions[0]["test_cases"][0]["expected_output"] == "public-out"


@pytest.mark.parametrize("role", ["teacher", "superadmin"])
async def test_owner_and_superadmin_can_change_a_test_case(make_user: MakeUser, role: str) -> None:
    owner = await make_user("teacher")
    editor = owner if role == "teacher" else await make_user(role)
    problem_id = await create_problem(owner, await create_class(owner))
    case_id = (await create_version(owner, problem_id))["test_cases"][0]["id"]

    patched = await editor.client.patch(f"/test-cases/{case_id}", json={"expected_output": "x"})
    deleted = await editor.client.delete(f"/test-cases/{case_id}")

    assert patched.json()["expected_output"] == "x"
    assert deleted.status_code == 204


async def test_teacher_can_copy_only_their_own_problem(make_user: MakeUser) -> None:
    owner, other = await make_user("teacher"), await make_user("teacher")
    owner_class, other_class = await create_class(owner), await create_class(other)
    problem_id = await create_problem(owner, owner_class)
    await create_version(owner, problem_id)

    stolen = await other.client.post(
        f"/problems/{problem_id}/copy",
        json={"target_class_id": other_class, "copy_test_cases": True},
    )
    copied = await owner.client.post(
        f"/problems/{problem_id}/copy",
        json={"target_class_id": owner_class, "copy_test_cases": True},
    )

    assert stolen.status_code == 403
    assert copied.status_code == 201


async def test_students_see_data_for_public_cases_only(make_user: MakeUser) -> None:
    teacher, student = await make_user("teacher"), await make_user("student")
    problem_id = await create_problem(teacher, await create_class(teacher, student))
    version = await create_version(teacher, problem_id)
    submission_id = await finish_submission(problem_id, student, version)

    cases = (await student.client.get(f"/problems/{problem_id}/test-cases")).json()
    assert [(c["input"], c["expected_output"]) for c in cases] == [
        ("public-in", "public-out"),
        (None, None),
    ]

    one = (await student.client.get(f"/submissions/{submission_id}")).json()
    listed = (await student.client.get(f"/problems/{problem_id}/submissions")).json()[0]
    for submission in (one, listed):
        outputs = {r["test_case_id"]: r["actual_output"] for r in submission["results"]}
        assert outputs == {cases[0]["id"]: "output for public-in", cases[1]["id"]: None}
        assert all(r["passed"] for r in submission["results"])

    seen_by_teacher = (await teacher.client.get(f"/submissions/{submission_id}")).json()
    assert {r["actual_output"] for r in seen_by_teacher["results"]} == {
        "output for public-in",
        "output for hidden-in",
    }
