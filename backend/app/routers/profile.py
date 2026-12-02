"""Profile and scoring-preference management."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import ensure_profile, get_current_user
from ..models import Profile, Project, Experience, Certification, UserPreference
from ..schemas import PreferenceUpdate, ProfileUpdate
from ..serializers import serialize_profile
from ..services.matching import DEFAULT_WEIGHTS, load_weights
from ..services.profile import compute_profile_completion

router = APIRouter(tags=["profile"])


@router.get("/profile")
def get_profile(user=Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    profile = ensure_profile(db, user)
    profile.profile_completion = compute_profile_completion(profile)
    db.commit()
    return serialize_profile(profile)


@router.put("/profile")
def update_profile(
    payload: ProfileUpdate,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    profile = ensure_profile(db, user)
    data = payload.model_dump(exclude_unset=True)

    projects = data.pop("projects", None)
    experiences = data.pop("experiences", None)
    certifications = data.pop("certifications", None)

    for field, value in data.items():
        if value is not None:
            setattr(profile, field, value.strip() if isinstance(value, str) else value)

    if payload.onboarding_completed is not None:
        profile.onboarding_completed = payload.onboarding_completed

    if projects is not None:
        db.query(Project).filter(Project.user_id == profile.id).delete()
        for item in projects:
            db.add(Project(user_id=profile.id, **item))
    if experiences is not None:
        db.query(Experience).filter(Experience.user_id == profile.id).delete()
        for item in experiences:
            db.add(Experience(user_id=profile.id, **item))
    if certifications is not None:
        db.query(Certification).filter(Certification.user_id == profile.id).delete()
        for item in certifications:
            db.add(Certification(user_id=profile.id, **item))

    db.flush()
    db.refresh(profile)
    # Required fields for onboarding completion; do not auto-complete when info is missing.
    core_complete = all([
        profile.full_name,
        profile.education_qualification or profile.degree,
        profile.graduation_year,
        profile.skills,
        profile.preferred_roles,
    ])
    if profile.onboarding_completed and not core_complete:
        profile.onboarding_completed = False
    profile.profile_completion = compute_profile_completion(profile)
    db.commit()
    db.refresh(profile)
    return serialize_profile(profile)


@router.get("/preferences")
def get_preferences(user=Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    preference = db.query(UserPreference).filter(UserPreference.user_id == user.id).first()
    if preference is None:
        preference = UserPreference(user_id=user.id, weights=DEFAULT_WEIGHTS)
        db.add(preference)
        db.commit()
        db.refresh(preference)
    return {
        "weights": load_weights(db, user.id),
        "email_notifications": preference.email_notifications,
        "reminder_days": preference.reminder_days,
        "defaults": DEFAULT_WEIGHTS,
    }


@router.put("/preferences")
def update_preferences(
    payload: PreferenceUpdate,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    preference = db.query(UserPreference).filter(UserPreference.user_id == user.id).first()
    if preference is None:
        preference = UserPreference(user_id=user.id, weights=DEFAULT_WEIGHTS)
        db.add(preference)
        db.commit()
        db.refresh(preference)

    if payload.weights is not None:
        merged = dict(DEFAULT_WEIGHTS)
        for key, value in payload.weights.items():
            if key in DEFAULT_WEIGHTS:
                try:
                    merged[key] = max(0.0, min(100.0, float(value)))
                except (TypeError, ValueError):
                    continue
        preference.weights = merged
    if payload.email_notifications is not None:
        preference.email_notifications = payload.email_notifications
    if payload.reminder_days is not None:
        preference.reminder_days = payload.reminder_days
    db.commit()
    return {
        "weights": load_weights(db, user.id),
        "email_notifications": preference.email_notifications,
        "reminder_days": preference.reminder_days,
        "defaults": DEFAULT_WEIGHTS,
    }
