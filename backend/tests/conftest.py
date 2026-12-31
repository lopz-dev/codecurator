"""Shared fixtures. Tests use a real PostgreSQL database, taken from DATABASE_URL."""
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from dataclasses import dataclass
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from httpx import ASGITransport, AsyncClient
from sqlalchemy.engine import make_url

from app.auth.security import hash_password
from app.core.config import settings
from app.db.session import AsyncSessionLocal, engine
from app.main import app
from app.models.user import User, UserRole
from app.services.execution import runner

BACKEND_DIR = Path(__file__).resolve().parent.parent
PASSWORD = "test-password"


@dataclass
class Account:
    """A logged-in user: `client` sends that user's cookies."""

    id: uuid.UUID
    client: AsyncClient


MakeUser = Callable[[str], Awaitable[Account]]


@pytest.fixture(scope="session", autouse=True)
def migrated_database() -> None:
    database = make_url(settings.database_url).database or ""
    if not database.endswith("_test"):
        pytest.exit(
            f"Refusing to run: tests write to the database, and '{database}' does not end in "
            "'_test'. Point DATABASE_URL at a test database.",
            returncode=1,
        )
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    command.upgrade(config, "head")


@pytest.fixture(autouse=True)
async def close_connections() -> AsyncIterator[None]:
    """Each test has its own event loop, and pooled connections can't move between loops."""
    yield
    await engine.dispose()


@pytest.fixture(autouse=True)
def no_sandbox(monkeypatch: pytest.MonkeyPatch) -> None:
    """Accept submissions without running them in Docker."""

    async def skip(submission_id: uuid.UUID) -> None:
        return None

    monkeypatch.setattr(runner, "run_submission", skip)


@pytest.fixture
async def make_user() -> AsyncIterator[MakeUser]:
    clients: list[AsyncClient] = []

    async def _make(role: str) -> Account:
        email = f"{role}-{uuid.uuid4().hex}@example.com"
        async with AsyncSessionLocal() as db:
            user = User(
                name=role, email=email, password_hash=hash_password(PASSWORD), role=UserRole(role)
            )
            db.add(user)
            await db.commit()
            user_id = user.id
        client = AsyncClient(transport=ASGITransport(app=app), base_url="http://test/api/v1")
        clients.append(client)
        response = await client.post("/auth/login", json={"email": email, "password": PASSWORD})
        assert response.status_code == 200, response.text
        return Account(id=user_id, client=client)

    yield _make
    for client in clients:
        await client.aclose()
