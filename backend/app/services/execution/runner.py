"""Sandboxed code execution runner."""
import asyncio
import logging
import os
import tempfile
import time
import uuid
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.session import AsyncSessionLocal
from app.models.submission import Submission, SubmissionResult, SubmissionStatus
from app.services.execution.sandbox import build_docker_flags, get_lang_config
from app.services.grading_service import compute_best_and_grade
from app.services.notification_service import notify_submission_graded

logger = logging.getLogger(__name__)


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
        except asyncio.TimeoutError:
            proc.kill()
            await proc.wait()
            elapsed = (time.monotonic() - start) * 1000
            return -1, "", "Time limit exceeded", elapsed
        elapsed = (time.monotonic() - start) * 1000
        return proc.returncode, stdout.decode(errors="replace"), stderr.decode(errors="replace"), elapsed
    except Exception as exc:
        elapsed = (time.monotonic() - start) * 1000
        return -1, "", str(exc), elapsed


async def run_submission(submission_id: uuid.UUID) -> None:
    """Main entry point for background execution of a submission."""
    async with AsyncSessionLocal() as db:
        # Load submission with relations
        result = await db.execute(
            select(Submission)
            .where(Submission.id == submission_id)
            .options(selectinload(Submission.problem))
        )
        submission = result.scalar_one_or_none()
        if submission is None:
            logger.error("Submission %s not found", submission_id)
            return

        # Mark as running
        submission.status = SubmissionStatus.running
        await db.commit()

        problem = submission.problem

        # Load latest test case version
        from app.services.test_case_service import get_latest_version
        from sqlalchemy.orm import selectinload as sload

        latest_version = await get_latest_version(problem.id, db)
        if latest_version is None:
            submission.status = SubmissionStatus.error
            await db.commit()
            await notify_submission_graded(
                submission.student_id, problem.title, problem.id, submission.id, False, db
            )
            return

        submission.test_case_version_id = latest_version.id
        await db.commit()

        try:
            lang_config = get_lang_config(submission.language)
        except ValueError as e:
            logger.error("Unsupported language: %s", e)
            submission.status = SubmissionStatus.error
            await db.commit()
            await notify_submission_graded(
                submission.student_id, problem.title, problem.id, submission.id, False, db
            )
            return

        # Write code to temp dir
        with tempfile.TemporaryDirectory() as tmpdir:
            code_path = Path(tmpdir) / lang_config.filename
            code_path.write_text(submission.code)
            os.chmod(tmpdir, 0o755)
            os.chmod(str(code_path), 0o644)

            memory_mb = problem.memory_limit_mb
            timeout_s = problem.timeout_ms / 1000.0
            docker_flags = build_docker_flags(memory_mb, tmpdir)

            # Compilation step (if needed)
            if lang_config.compile_cmd:
                compile_cmd = [
                    "docker", "run",
                    *docker_flags,
                    lang_config.image,
                    *lang_config.compile_cmd,
                ]
                rc, _, stderr, _ = await _run_process(compile_cmd, timeout_s=30.0)
                if rc != 0:
                    submission.status = SubmissionStatus.error
                    await db.commit()
                    await notify_submission_graded(
                        submission.student_id, problem.title, problem.id, submission.id, False, db
                    )
                    logger.info("Compile error for submission %s: %s", submission_id, stderr)
                    return

            # Run against each test case
            test_cases = latest_version.test_cases
            for tc in test_cases:
                run_cmd = [
                    "docker", "run",
                    *docker_flags,
                    "-i",  # stdin
                    lang_config.image,
                    *lang_config.run_cmd,
                ]
                rc, stdout, stderr, elapsed_ms = await _run_process(
                    run_cmd, stdin_data=tc.input, timeout_s=timeout_s
                )

                passed = rc == 0 and stdout.rstrip() == tc.expected_output.rstrip()

                db.add(
                    SubmissionResult(
                        submission_id=submission.id,
                        test_case_id=tc.id,
                        passed=passed,
                        actual_output=stdout[:10000] if stdout else None,
                        runtime_ms=int(elapsed_ms),
                        error_output=stderr[:5000] if stderr and not passed else None,
                    )
                )

            submission.status = SubmissionStatus.done
            await db.commit()

        # Compute grade and best submission
        await compute_best_and_grade(problem.id, submission.student_id, db)

        # Notify student
        await notify_submission_graded(
            submission.student_id, problem.title, problem.id, submission.id, True, db
        )

        logger.info("Submission %s completed", submission_id)
