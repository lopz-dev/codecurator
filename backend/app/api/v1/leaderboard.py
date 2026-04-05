import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.middleware import get_current_user
from app.db.session import get_db
from app.models.enrollment import Enrollment
from app.models.grade import Grade
from app.models.problem import Problem
from app.models.submission import Submission, SubmissionStatus
from app.models.submission import SubmissionResult
from app.models.user import User, UserRole
from app.schemas.leaderboard import LeaderboardEntry, ProblemLeaderboardEntry
from app.services.class_service import get_class_by_id, is_student_enrolled, get_students
from app.services.problem_service import get_problem_by_id

router = APIRouter(tags=["leaderboard"])


@router.get("/classes/{class_id}/leaderboard", response_model=list[LeaderboardEntry])
async def get_leaderboard(
    class_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[LeaderboardEntry]:
    class_ = await get_class_by_id(class_id, db)
    if class_ is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)

    # Access check
    if current_user.role == UserRole.teacher:
        if class_.teacher_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    elif current_user.role == UserRole.student:
        enrolled = await is_student_enrolled(class_id, current_user.id, db)
        if not enrolled:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)

    # Get all enrolled students
    students = await get_students(class_, db)

    # Get all published problems in this class
    probs_result = await db.execute(
        select(Problem).where(
            and_(Problem.class_id == class_id, Problem.is_published == True)  # noqa: E712
        )
    )
    problems = probs_result.scalars().all()

    if not problems:
        return []

    now = datetime.now(timezone.utc)

    # For student visibility: if any active problem has leaderboard hidden before deadline
    if current_user.role == UserRole.student:
        for p in problems:
            if (
                not p.leaderboard_visible_before_deadline
                and p.deadline
                and p.deadline > now
            ):
                return []

    problem_ids = [p.id for p in problems]

    # Build leaderboard: per student, count solved problems + sum runtime
    entries = []
    for student in students:
        # Grades for this student on problems in this class
        grades_result = await db.execute(
            select(Grade).where(
                and_(
                    Grade.student_id == student.id,
                    Grade.problem_id.in_(problem_ids),
                )
            )
        )
        grades = grades_result.scalars().all()

        problems_solved = 0
        total_runtime_ms = 0
        total_score = 0.0

        for grade in grades:
            # Check if best submission is fully passing (all test cases passed)
            best_sub_result = await db.execute(
                select(Submission).where(
                    and_(
                        Submission.id == grade.submission_id,
                        Submission.is_best == True,  # noqa: E712
                    )
                )
            )
            best_sub = best_sub_result.scalar_one_or_none()
            if best_sub:
                # Count passed results
                results_result = await db.execute(
                    select(SubmissionResult).where(SubmissionResult.submission_id == best_sub.id)
                )
                results = results_result.scalars().all()
                if results and all(r.passed for r in results):
                    problems_solved += 1
                    total_runtime_ms += sum(r.runtime_ms for r in results)
                total_score += grade.final_score

        display_name = student.name
        if class_.anonymity_mode and current_user.role == UserRole.student:
            idx = next(
                (i + 1 for i, s in enumerate(students) if s.id == student.id), 0
            )
            display_name = f"Student #{idx}"

        entries.append(
            LeaderboardEntry(
                rank=0,  # Will be set after sorting
                student_id=student.id,
                display_name=display_name,
                problems_solved=problems_solved,
                total_runtime_ms=total_runtime_ms,
                final_score=total_score,
            )
        )

    # Sort: most solved first, then lowest runtime
    entries.sort(key=lambda e: (-e.problems_solved, e.total_runtime_ms))

    # Assign ranks
    for i, entry in enumerate(entries):
        entry.rank = i + 1

    return entries


@router.get("/problems/{problem_id}/leaderboard", response_model=list[ProblemLeaderboardEntry])
async def get_problem_leaderboard(
    problem_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ProblemLeaderboardEntry]:
    problem = await get_problem_by_id(problem_id, db)
    if problem is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)

    class_ = await get_class_by_id(problem.class_id, db)
    if class_ is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)

    if current_user.role == UserRole.teacher:
        if class_.teacher_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    elif current_user.role == UserRole.student:
        enrolled = await is_student_enrolled(problem.class_id, current_user.id, db)
        if not enrolled:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)

    students = await get_students(class_, db)

    entries = []
    for student in students:
        # Find best submission (is_best=True) for this student on this problem
        best_sub_result = await db.execute(
            select(Submission).where(
                and_(
                    Submission.problem_id == problem_id,
                    Submission.student_id == student.id,
                    Submission.is_best == True,  # noqa: E712
                    Submission.status == SubmissionStatus.done,
                )
            )
        )
        best_sub = best_sub_result.scalar_one_or_none()

        if best_sub is None:
            entries.append(ProblemLeaderboardEntry(
                rank=0,
                student_id=student.id,
                display_name=student.name,
                tests_passed=0,
                total_tests=0,
                best_runtime_ms=0,
                score=0.0,
                status="no_submission",
            ))
            continue

        results_result = await db.execute(
            select(SubmissionResult).where(SubmissionResult.submission_id == best_sub.id)
        )
        results = results_result.scalars().all()
        tests_passed = sum(1 for r in results if r.passed)
        total_tests = len(results)
        best_runtime_ms = sum(r.runtime_ms for r in results)

        if total_tests == 0:
            sub_status = "failed"
        elif tests_passed == total_tests:
            sub_status = "passed"
        elif tests_passed > 0:
            sub_status = "partial"
        else:
            sub_status = "failed"

        grade_result = await db.execute(
            select(Grade).where(
                and_(Grade.student_id == student.id, Grade.problem_id == problem_id)
            )
        )
        grade = grade_result.scalar_one_or_none()
        score = grade.final_score if grade else 0.0

        display_name = student.name
        if class_.anonymity_mode and current_user.role == UserRole.student:
            idx = next((i + 1 for i, s in enumerate(students) if s.id == student.id), 0)
            display_name = f"Student #{idx}"

        entries.append(ProblemLeaderboardEntry(
            rank=0,
            student_id=student.id,
            display_name=display_name,
            tests_passed=tests_passed,
            total_tests=total_tests,
            best_runtime_ms=best_runtime_ms,
            score=score,
            status=sub_status,
        ))

    # Sort: passed first → most tests passed → fastest runtime
    status_order = {"passed": 0, "partial": 1, "failed": 2, "no_submission": 3}
    entries.sort(key=lambda e: (status_order[e.status], -e.tests_passed, e.best_runtime_ms))

    for i, entry in enumerate(entries):
        entry.rank = i + 1

    return entries
