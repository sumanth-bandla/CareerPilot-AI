"""Non-secret runtime configuration exposed to the frontend."""

from __future__ import annotations

from fastapi import APIRouter

from ..config import settings
from ..services.matching import DEFAULT_WEIGHTS, WEIGHT_LABELS

router = APIRouter(prefix="/config", tags=["configuration"])


@router.get("/status")
def status() -> dict:
    return {
        "app": settings.app_name,
        "tagline": "Your Career. Your Intelligence. Your Next Opportunity.",
        "environment": settings.environment,
        "integrations": {
            "supabase": settings.supabase_configured,
            "gemini": settings.gemini_configured,
            "demo_auth": settings.demo_auth_enabled,
            "database": "postgres" if not settings.is_sqlite else "sqlite",
            "storage": "supabase" if settings.supabase_storage_configured else "local",
        },
        "limits": {
            "max_upload_mb": settings.max_upload_mb,
            "rate_limit_per_minute": settings.rate_limit_per_minute,
        },
        "scoring_weights": DEFAULT_WEIGHTS,
        "weight_labels": WEIGHT_LABELS,
        "required_setup": [
            item
            for item in [
                None if settings.supabase_configured else "Backend: SUPABASE_URL + SUPABASE_JWT_SECRET (or JWKS access). Frontend: VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY.",
                None if settings.gemini_configured else "GEMINI_API_KEY (backend, optional but recommended for AI features)",
                "Set ALLOW_DEMO_AUTH=false and a strong SECRET_KEY before production",
                "Apply supabase/migrations/0001_init.sql in Supabase SQL Editor",
            ]
            if item
        ],
        "notices": [
            "Demo records are labelled DEMO and are never presented as verified live vacancies.",
            "AI output must be checked against official notifications.",
            "CareerPilot never submits applications automatically.",
        ],
    }
