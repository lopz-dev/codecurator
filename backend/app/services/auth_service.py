import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.security import verify_password
from app.auth.tokens import (
    create_access_token,
    create_refresh_token,
    decode_refresh_token,
    hash_token,
)
from app.models.user import RefreshToken, User


async def authenticate_user(email: str, password: str, db: AsyncSession) -> User | None:
    result = await db.execute(select(User).where(User.email == email, User.is_active == True))  # noqa: E712
    user = result.scalar_one_or_none()
    if user is None or not verify_password(password, user.password_hash):
        return None
    return user


async def issue_tokens(user: User, db: AsyncSession) -> tuple[str, str]:
    """Create access + refresh tokens; persist refresh token hash. Returns (access, refresh)."""
    access = create_access_token(user.id, user.role.value)
    raw_refresh, expires_at = create_refresh_token(user.id)

    token_hash = hash_token(raw_refresh)
    db_token = RefreshToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=expires_at,
        revoked=False,
    )
    db.add(db_token)
    await db.commit()

    return access, raw_refresh


async def rotate_refresh_token(
    raw_refresh: str, db: AsyncSession
) -> tuple[str, str, User] | None:
    """Validate refresh token, revoke old one, issue new pair. Returns (access, refresh, user) or None."""
    from jose import JWTError

    try:
        payload = decode_refresh_token(raw_refresh)
        user_id = uuid.UUID(payload["sub"])
    except (JWTError, ValueError):
        return None

    token_hash = hash_token(raw_refresh)
    result = await db.execute(
        select(RefreshToken).where(
            RefreshToken.token_hash == token_hash,
            RefreshToken.revoked == False,  # noqa: E712
            RefreshToken.expires_at > datetime.now(UTC),
        )
    )
    db_token = result.scalar_one_or_none()
    if db_token is None:
        return None

    # Revoke old token
    db_token.revoked = True

    # Fetch user
    user_result = await db.execute(select(User).where(User.id == user_id, User.is_active == True))  # noqa: E712
    user = user_result.scalar_one_or_none()
    if user is None:
        await db.commit()
        return None

    # Issue new pair
    access = create_access_token(user.id, user.role.value)
    new_raw, new_expires = create_refresh_token(user.id)
    new_hash = hash_token(new_raw)

    new_token = RefreshToken(
        user_id=user.id,
        token_hash=new_hash,
        expires_at=new_expires,
        revoked=False,
    )
    db.add(new_token)
    await db.commit()

    return access, new_raw, user


async def revoke_refresh_token(raw_refresh: str, db: AsyncSession) -> None:
    token_hash = hash_token(raw_refresh)
    result = await db.execute(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    )
    db_token = result.scalar_one_or_none()
    if db_token:
        db_token.revoked = True
        await db.commit()
