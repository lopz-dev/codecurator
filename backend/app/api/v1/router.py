from fastapi import APIRouter

from app.api.v1 import (
    admin,
    auth,
    classes,
    leaderboard,
    notifications,
    problems,
    submissions,
    test_cases,
    users,
)

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(classes.router)
api_router.include_router(problems.router)
api_router.include_router(test_cases.router)
api_router.include_router(submissions.router)
api_router.include_router(leaderboard.router)
api_router.include_router(notifications.router)
api_router.include_router(admin.router)
