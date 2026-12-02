"""Demo session and current-user endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from ..auth import CurrentUser, create_demo_token
from ..config import settings
from ..deps import ensure_profile, get_current_user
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
    if not settings.allow_demo_auth:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo authentication is disabled. Configure Supabase authentication.",
        )
    token, user_id = create_demo_token(str(payload.email), payload.name)
    user = CurrentUser(
        id=user_id,
        email=str(payload.email).lower(),
        name=payload.name.strip(),
        is_demo=True,
    )
    profile = ensure_profile(db, user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "demo": True,
        "user": {
            "id": profile.id,
            "email": profile.email,
            "name": profile.full_name,
            "is_demo": True,
        },
    }


@router.get("/me")
def me(user: CurrentUser = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    profile = ensure_profile(db, user)
    return {
        "id": profile.id,
        "email": profile.email,
        "name": profile.full_name,
        "is_demo": user.is_demo,
        "onboarding_completed": profile.onboarding_completed,
        "profile_completion": profile.profile_completion,
    }
