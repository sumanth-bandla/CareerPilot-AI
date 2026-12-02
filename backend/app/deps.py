"""Shared FastAPI dependencies."""

from __future__ import annotations

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .auth import CurrentUser, decode_token
from .database import get_db
from .models import Profile
from .services.profile import compute_profile_completion

bearer = HTTPBearer(auto_error=False)


def ensure_profile(db: Session, user: CurrentUser) -> Profile:
    profile = db.get(Profile, user.id)
    if profile is None:
        profile = Profile(
            id=user.id,
            email=user.email,
            full_name=user.name,
            skills=[],
            programming_languages=[],
            tools=[],
            preferred_roles=[],
            preferred_industries=[],
            preferred_locations=[],
        )
        db.add(profile)
        try:
            db.commit()
        except Exception:
            db.rollback()
            profile = db.get(Profile, user.id)
            if profile is None:
                raise
        db.refresh(profile)
    elif user.email and profile.email != user.email:
        profile.email = user.email
        db.commit()
    profile.profile_completion = compute_profile_completion(profile)
    return profile


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> CurrentUser:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = decode_token(credentials.credentials)
    ensure_profile(db, user)
    return user


def get_current_profile(
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Profile:
    return ensure_profile(db, user)
