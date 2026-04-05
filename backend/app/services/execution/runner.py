"""Sandboxed code execution runner."""
import asyncio
import contextlib
import logging
import os
import tempfile
import time
import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.db.session import AsyncSessionLocal
from app.models.submission import Submission, SubmissionResult, SubmissionStatus
from app.services.execution.sandbox import LangConfig, build_docker_create_flags, get_lang_config
from app.services.grading_service import compute_best_and_grade
from app.services.notification_service import notify_submission_graded

logger = logging.getLogger(__name__)


def _judge_verdict(rc: int, stdout: str, stderr: str) -> str:
    """
    Map raw execution results to a standard competitive-programming verdict.
    Raw stderr is never exposed to students — only the verdict label is stored.
    """
    # Sentinel set by _run_process on asyncio.TimeoutError
    if stderr == "Time limit exceeded":
        return "Time Limit Exceeded"

    # Docker OOM-kill (SIGKILL = 137); Python MemoryError exits with rc=1
    if rc == 137 or "MemoryError" in stderr:
        return "Memory Limit Exceeded"

    # Segmentation fault (SIGSEGV = 139)
    if rc == 139:
        return "Runtime Error"

    # Syntax / compilation failures
    COMPILE_SIGNALS = (
        "SyntaxError", "IndentationError",  # Python
        "error:", "undefined reference",     # gcc / g++
        "cannot find symbol",                # javac
    )
    if rc != 0 and any(sig in stderr for sig in COMPILE_SIGNALS):
        return "Compile Error"

    # Runaway output
    if len(stdout) >= 10000:
        return "Output Limit Exceeded"

    # Any other non-zero exit
    if rc != 0:
        return "Runtime Error"

    # rc == 0 but output didn't match
    return "Wrong Answer"


async def _run_process(
    cmd: list[str],
    stdin_data: str | None = None,
    timeout_s: float = 10.0,
) -> tuple[int, str, str, float]:
    """Run command, return (returncode, stdout, stderr, elapsed_ms)."""
    start = time.monotonic()
    try:
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdin=asyncio.subprocess.PIPE if stdin_data is not None else None,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdin_bytes = stdin_data.encode() if stdin_data else None
        try:
            stdout, stderr = await asyncio.wait_for(
                proc.communicate(stdin_bytes), timeout=timeout_s
            )
        except TimeoutError:
            proc.kill()
            await proc.wait()
            elapsed = (time.monotonic() - start) * 1000
            return -1, "", "Time limit exceeded", elapsed
        elapsed = (time.monotonic() - start) * 1000
        rc = proc.returncode if proc.returncode is not None else -1
        return rc, stdout.decode(errors="replace"), stderr.decode(errors="replace"), elapsed
    except Exception as exc:
        elapsed = (time.monotonic() - start) * 1000
        return -1, "", str(exc), elapsed


async def _ensure_image(image: str) -> None:
    """Pull the sandbox image; docker pull is a no-op if the image already exists."""
    logger.info("[sandbox] Pulling image %s (no-op if already present)…", image)
    rc, _, stderr, elapsed = await _run_process(["docker", "pull", image], timeout_s=300.0)
    if rc != 0:
        raise RuntimeError(f"Failed to pull image {image}: {stderr[:300]}")
    logger.info("[sandbox] Image %s ready (%.0f ms)", image, elapsed)


async def _run_in_sandbox(
    lang_config: LangConfig,
    code: str,
    stdin_data: str,
    memory_mb: int,
    timeout_s: float,
    submission_id: uuid.UUID,
    tc_index: int,
) -> tuple[int, str, str, float]:
    """
    Run code against one test input using docker create + docker cp + docker start.
    Code is injected via `docker cp` — no host-path volume mounts needed.
    """
    docker_flags = build_docker_create_flags(memory_mb)
    tmp_path: str | None = None
    container_id: str | None = None

    try:
        # 1. Create the container (does NOT start it yet)
        create_cmd = ["docker", "create", *docker_flags, lang_config.image, *lang_config.cmd]
        logger.info("[sandbox] sub=%s tc=%d  docker create %s", submission_id, tc_index, lang_config.image)
        rc, container_id, stderr, elapsed = await _run_process(create_cmd, timeout_s=30.0)
        container_id = container_id.strip()
        if rc != 0 or not container_id:
            logger.error("[sandbox] sub=%s tc=%d  docker create failed (%.0f ms): %s", submission_id, tc_index, elapsed, stderr[:300])
            return -1, "", f"Container creation failed: {stderr[:500]}", elapsed

        logger.info("[sandbox] sub=%s tc=%d  container %s created (%.0f ms)", submission_id, tc_index, container_id[:12], elapsed)

        # 2. Write code to a temp file, then docker cp it into the container's /tmp.
        # chmod 0o644 so the non-root container user (1000) can read it after docker cp
        # preserves the source file's permissions (default NamedTemporaryFile is 0600).
        with tempfile.NamedTemporaryFile(suffix=f"_{lang_config.filename}", delete=False) as tmp:
            tmp.write(code.encode())
            tmp_path = tmp.name
        os.chmod(tmp_path, 0o644)

        cp_cmd = ["docker", "cp", tmp_path, f"{container_id}:/tmp/{lang_config.filename}"]
        logger.info("[sandbox] sub=%s tc=%d  docker cp -> /tmp/%s", submission_id, tc_index, lang_config.filename)
        rc_cp, _, cp_err, elapsed = await _run_process(cp_cmd, timeout_s=10.0)
        if rc_cp != 0:
            logger.error("[sandbox] sub=%s tc=%d  docker cp failed (%.0f ms): %s", submission_id, tc_index, elapsed, cp_err[:300])
            return -1, "", f"docker cp failed: {cp_err[:500]}", elapsed

        # 3. Start container and pipe test-case stdin
        logger.info("[sandbox] sub=%s tc=%d  docker start (timeout=%.1fs)", submission_id, tc_index, timeout_s)
        start_cmd = ["docker", "start", "-ai", container_id]
        rc, stdout, stderr, elapsed = await _run_process(start_cmd, stdin_data=stdin_data, timeout_s=timeout_s)
        logger.info(
            "[sandbox] sub=%s tc=%d  exit=%d stdout=%r stderr=%r (%.0f ms)",
            submission_id, tc_index, rc, stdout[:200], stderr[:200], elapsed,
        )
        return rc, stdout, stderr, elapsed

    finally:
        if container_id:
            await _run_process(["docker", "rm", "-f", container_id], timeout_s=10.0)
        if tmp_path:
            with contextlib.suppress(Exception):
                os.unlink(tmp_path)


async def _mark_error(submission: Submission, problem: Any, db: Any) -> None:
    submission.status = SubmissionStatus.error
    await db.commit()
    await notify_submission_graded(submission.student_id, problem.title, problem.id, submission.id, False, db)


async def run_submission(submission_id: uuid.UUID) -> None:
    """Main entry point for background execution of a submission."""
    logger.info("[runner] Starting submission %s", submission_id)

    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(Submission)
            .where(Submission.id == submission_id)
            .options(selectinload(Submission.problem))
        )
        submission = result.scalar_one_or_none()
        if submission is None:
            logger.error("[runner] Submission %s not found", submission_id)
            return

        submission.status = SubmissionStatus.running
        await db.commit()
        logger.info("[runner] sub=%s  language=%s problem=%s", submission_id, submission.language, submission.problem.title)

        problem = submission.problem

        from app.services.test_case_service import get_latest_version

        latest_version = await get_latest_version(problem.id, db)
        if latest_version is None:
            logger.error("[runner] sub=%s  no test case version found", submission_id)
            await _mark_error(submission, problem, db)
            return

        logger.info("[runner] sub=%s  test case version=%d  cases=%d", submission_id, latest_version.version_number, len(latest_version.test_cases))
        submission.test_case_version_id = latest_version.id
        await db.commit()

        try:
            lang_config = get_lang_config(submission.language)
        except ValueError as e:
            logger.error("[runner] sub=%s  unsupported language: %s", submission_id, e)
            await _mark_error(submission, problem, db)
            return

        try:
            await _ensure_image(lang_config.image)
        except RuntimeError as e:
            logger.error("[runner] sub=%s  %s", submission_id, e)
            await _mark_error(submission, problem, db)
            return

        memory_mb = problem.memory_limit_mb
        timeout_s = problem.timeout_ms / 1000.0
        passed_count = 0

        for i, tc in enumerate(latest_version.test_cases):
            rc, stdout, stderr, elapsed_ms = await _run_in_sandbox(
                lang_config=lang_config,
                code=submission.code,
                stdin_data=tc.input or "",
                memory_mb=memory_mb,
                timeout_s=timeout_s,
                submission_id=submission_id,
                tc_index=i,
            )

            passed = rc == 0 and stdout.rstrip() == tc.expected_output.rstrip()
            if passed:
                passed_count += 1
            db.add(SubmissionResult(
                submission_id=submission.id,
                test_case_id=tc.id,
                passed=passed,
                actual_output=stdout[:10000] if stdout else None,
                runtime_ms=int(elapsed_ms),
                error_output=None if passed else _judge_verdict(rc, stdout, stderr),
            ))

        submission.status = SubmissionStatus.done
        await db.commit()
        logger.info("[runner] sub=%s  done — %d/%d passed", submission_id, passed_count, len(latest_version.test_cases))

        await compute_best_and_grade(problem.id, submission.student_id, db)
        await notify_submission_graded(submission.student_id, problem.title, problem.id, submission.id, True, db)
