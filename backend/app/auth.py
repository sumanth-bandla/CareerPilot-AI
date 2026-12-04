"""JWT verification for Supabase sessions and the labelled local demo session."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import HTTPException, status
from jwt import PyJWKClient

from .config import settings

_jwks_client: PyJWKClient | None = None


@dataclass(slots=True)
class CurrentUser:
    id: str
    email: str | None
    name: str | None
    is_demo: bool = False


def _jwks() -> PyJWKClient:
    global _jwks_client
    if _jwks_client is None:
        if not settings.jwks_url:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Supabase authentication is not configured on the server.",
            )
        _jwks_client = PyJWKClient(settings.jwks_url, cache_keys=True, lifespan=300)
    return _jwks_client


def decode_token(token: str) -> CurrentUser:
    """Verify a Supabase access token (or a demo token when enabled)."""
    try:
        unverified = jwt.decode(token, options={"verify_signature": False, "verify_aud": False})
    except jwt.PyJWTError as exc:  # malformed token
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session token.") from exc

    token_type = unverified.get("type")
    if token_type == "demo":
        if not settings.demo_auth_enabled:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Demo authentication is disabled.",
            )
        try:
            payload = jwt.decode(
                token,
                settings.dev_jwt_secret,
                algorithms=["HS256"],
                options={"require": ["exp", "sub"]},
            )
        except jwt.PyJWTError as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid demo session.") from exc
        return CurrentUser(
            id=str(payload["sub"]),
            email=payload.get("email"),
            name=payload.get("name"),
            is_demo=True,
        )

    claims: dict
    if settings.supabase_jwt_secret:
        try:
            claims = jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=["HS256"],
                audience="authenticated",
                issuer=f"{settings.supabase_url.rstrip('/')}/auth/v1" if settings.supabase_url else None,
                options={"verify_iss": bool(settings.supabase_url)},
            )
        except jwt.PyJWTError as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session.") from exc
    else:
        try:
            signing_key = _jwks().get_signing_key_from_jwt(token)
            claims = jwt.decode(
                token,
                signing_key.key,
                algorithms=["RS256", "ES256", "EdDSA"],
                audience="authenticated",
                issuer=f"{settings.supabase_url.rstrip('/')}/auth/v1" if settings.supabase_url else None,
                options={"require": ["exp", "sub"], "verify_iss": bool(settings.supabase_url)},
            )
        except HTTPException:
            raise
        except jwt.PyJWTError as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session.") from exc
        except Exception as exc:  # JWKS/network failure must not leak internals
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Authentication provider is temporarily unavailable.",
            ) from exc

    metadata = claims.get("user_metadata") or {}
    return CurrentUser(
        id=str(claims["sub"]),
        email=claims.get("email"),
        name=metadata.get("full_name") or metadata.get("name"),
    )


def create_demo_token(email: str, name: str) -> tuple[str, str]:
    """Create a deterministic demo identity. Development only, never a password store."""
    if not settings.demo_auth_enabled:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Demo authentication is disabled.")
    safe_email = email.strip().lower()
    user_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"careerpilot-demo:{safe_email}"))
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "email": safe_email,
        "name": name.strip() or safe_email.split("@")[0],
        "type": "demo",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=settings.dev_token_minutes)).timestamp()),
    }
    return jwt.encode(payload, settings.dev_jwt_secret, algorithm="HS256"), user_id
