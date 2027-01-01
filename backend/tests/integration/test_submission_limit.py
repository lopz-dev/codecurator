import asyncio

from tests.conftest import MakeUser
from tests.integration.helpers import create_class, create_problem, create_version

SUBMISSION = {"language": "python", "code": "print(1)"}


async def test_simultaneous_submissions_cannot_exceed_the_limit(make_user: MakeUser) -> None:
    teacher, student = await make_user("teacher"), await make_user("student")
    problem_id = await create_problem(
        teacher, await create_class(teacher, student), submission_limit=2
    )
    await create_version(teacher, problem_id)
    url = f"/problems/{problem_id}/submissions"
    # Open the pooled connections first; otherwise connection setup spaces the requests out
    await asyncio.gather(*[student.client.get(url) for _ in range(8)])

    responses = await asyncio.gather(
        *[student.client.post(url, json=SUBMISSION) for _ in range(8)]
    )

    assert sorted(r.status_code for r in responses) == [202] * 2 + [429] * 6
    assert len((await student.client.get(url)).json()) == 2


async def test_no_limit_accepts_every_submission(make_user: MakeUser) -> None:
    teacher, student = await make_user("teacher"), await make_user("student")
    problem_id = await create_problem(teacher, await create_class(teacher, student))
    url = f"/problems/{problem_id}/submissions"

    responses = [await student.client.post(url, json=SUBMISSION) for _ in range(3)]

    assert [r.status_code for r in responses] == [202] * 3
