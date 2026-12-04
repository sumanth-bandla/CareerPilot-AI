"""CareerPilot AI FastAPI application entrypoint."""

from __future__ import annotations

import logging
import time
import uuid
from collections import defaultdict, deque
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from . import __version__
from .config import settings
from .database import SessionLocal, init_db
from .routers import (
    applications,
    assistant,
    auth,
    config,
    dashboard,
    matching,
    notifications,
    opportunities,
    profile,
    resume,
    saved_jobs,
    skills,
)
from .seed import seed_database

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("careerpilot")

RATE_LIMITS = {
    "/api/auth/demo-session": (20, 60),
    "/api/assistant/chat": (30, 60),
    "/api/resume/upload": (10, 60),
}
DEFAULT_RATE_LIMIT = (settings.rate_limit_per_minute, 60)
_buckets: dict[str, deque[float]] = defaultdict(deque)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.effective_storage_dir.mkdir(parents=True, exist_ok=True)
    init_db()
    if settings.seed_demo_data:
        db = SessionLocal()
        try:
            result = seed_database(db)
            if result["opportunities"]:
                logger.info("Seeded %s demo opportunities and %s skills.", result["opportunities"], result["skills"])
        except Exception as exc:  # noqa: BLE001 - startup should explain, not leak
            db.rollback()
            logger.warning(
                "Demo seed skipped/failed. Apply supabase/migrations if using Supabase: %s",
                exc,
            )
        finally:
            db.close()
    if settings.is_production and settings.demo_auth_enabled:
        logger.warning("SECURITY: ALLOW_DEMO_AUTH is enabled in production. Disable it.")
    logger.info(
        "%s %s started | env=%s | db=%s | gemini=%s | supabase=%s",
        settings.app_name,
        __version__,
        settings.environment,
        "sqlite" if settings.is_sqlite else "postgres",
        settings.gemini_configured,
        settings.supabase_configured,
    )
    yield


app = FastAPI(
    title="CareerPilot AI API",
    description=(
        "Career discovery, eligibility assessment, resume intelligence and application tracking. "
        "Demo records are marked DEMO and are never claimed as verified live vacancies."
    ),
    version=__version__,
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if "*" in settings.cors_origin_list else settings.cors_origin_list,
    allow_origin_regex=r"https://.*\.vercel\.app" if "*" in settings.cors_origin_list else None,
    allow_credentials=False if "*" in settings.cors_origin_list else True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
    max_age=600,
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    if settings.is_production:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


@app.middleware("http")
async def rate_limit(request: Request, call_next):
    if request.method == "OPTIONS":
        return await call_next(request)
    path = request.url.path
    if path in {"/api/health", "/api/config/status", "/", "/docs", "/openapi.json"}:
        return await call_next(request)
    limit, window = RATE_LIMITS.get(path, DEFAULT_RATE_LIMIT)
    client = request.client.host if request.client else "unknown"
    key = f"{client}:{path}"
    now = time.monotonic()
    bucket = _buckets[key]
    while bucket and now - bucket[0] > window:
        bucket.popleft()
    if len(bucket) >= limit:
        return JSONResponse(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            content={"detail": "Too many requests. Please slow down and try again shortly."},
            headers={"Retry-After": str(max(1, int(window - (now - bucket[0]))))},
        )
    bucket.append(now)
    return await call_next(request)


@app.exception_handler(RequestValidationError)
async def validation_handler(_request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Request validation failed.",
            "errors": [
                {"field": ".".join(str(part) for part in error.get("loc", [])), "message": error.get("msg", "Invalid value")}
                for error in exc.errors()
            ],
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    request_id = uuid.uuid4().hex[:12]
    logger.exception("Unhandled error %s on %s %s", request_id, request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={
            "detail": "An unexpected server error occurred. Please try again.",
            "request_id": request_id,
        },
    )


@app.get("/", tags=["meta"])
def root() -> dict:
    return {
        "app": settings.app_name,
        "tagline": "Your Career. Your Intelligence. Your Next Opportunity.",
        "version": __version__,
        "docs": "/docs",
        "health": "/api/health",
    }


@app.get("/api/health", tags=["meta"])
def health() -> dict:
    db_status = "ok"
    opportunities = 0
    try:
        db = SessionLocal()
        db.execute(text("SELECT 1"))
        from .models import Opportunity

        opportunities = db.query(Opportunity).count()
        db.close()
    except Exception as exc:  # noqa: BLE001
        logger.warning("Health check database failure: %s", exc)
        db_status = "unavailable"
    return {
        "status": "ok" if db_status == "ok" else "degraded",
        "version": __version__,
        "environment": settings.environment,
        "database": db_status,
        "demo_opportunities": opportunities,
        "integrations": {
            "gemini": settings.gemini_configured,
            "supabase": settings.supabase_configured,
            "demo_auth": settings.demo_auth_enabled,
        },
    }


app.include_router(auth.router, prefix=settings.api_prefix)
app.include_router(profile.router, prefix=settings.api_prefix)
app.include_router(opportunities.router, prefix=settings.api_prefix)
app.include_router(matching.router, prefix=settings.api_prefix)
app.include_router(saved_jobs.router, prefix=settings.api_prefix)
app.include_router(applications.router, prefix=settings.api_prefix)
app.include_router(resume.router, prefix=settings.api_prefix)
app.include_router(assistant.router, prefix=settings.api_prefix)
app.include_router(skills.router, prefix=settings.api_prefix)
app.include_router(notifications.router, prefix=settings.api_prefix)
app.include_router(dashboard.router, prefix=settings.api_prefix)
app.include_router(config.router, prefix=settings.api_prefix)
