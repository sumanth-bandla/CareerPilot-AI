"""Demo session and current-user endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from ..auth import CurrentUser, create_demo_token
from ..config import settings
from ..deps import ensure_profile, get_current_profile, get_current_user
from ..schemas import DemoSessionRequest
from ..database import get_db
from sqlalchemy.orm import Session

router = APIRouter(prefix="/auth", tags=["authentication"])


@router.post("/demo-session")
def demo_session(payload: DemoSessionRequest, db: Session = Depends(get_db)) -> dict:
    """Create a clearly-labelled demo session without storing any password.

    This endpoint is disabled with ALLOW_DEMO_AUTH=false and exists so the app
    can be evaluated before Supabase credentials are supplied. Real deployments
    use Supabase Auth on the frontend and verified JWTs on the backend.
    """
    if not settings.demo_auth_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo authentication is disabled. Configure Supabase authentication.",
        )
    token, user_id = create_demo_token(str(payload.email), payload.name)
    user = CurrentUser(
        id=user_id,
        email=str(payload.email),
        name=payload.name,
        is_demo=True,
    )
    profile = ensure_profile(db, user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": settings.dev_token_minutes * 60,
        "demo": True,
        "user": {
            "id": user.id,
            "email": user.email,
            "name": profile.full_name or user.name,
            "is_demo": True,
            "onboarding_completed": profile.onboarding_completed,
            "profile_completion": profile.profile_completion,
        },
        "warning": "Demo session only. Do not use for real personal data or production.",
    }


@router.get("/me")
def me(user=Depends(get_current_user), profile=Depends(get_current_profile)) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "name": profile.full_name or user.name,
        "is_demo": user.is_demo,
        "onboarding_completed": profile.onboarding_completed,
        "profile_completion": profile.profile_completion,
    }
