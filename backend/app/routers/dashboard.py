"""Dashboard aggregation endpoint."""

from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import ensure_profile, get_current_user
from ..models import (
    Application,
    JobMatch,
    Notification,
    Opportunity,
    SavedJob,
)
from ..serializers import serialize_opportunity
from ..services.matching import analyze_profile, score_opportunity, load_weights
from ..services.notifications import sync_deadline_reminders
from ..services.profile import profile_leaves

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

ELIGIBILITY_RANK = {"eligible": 0, "possibly_eligible": 1, "insufficient_information": 2, "not_eligible": 3}


def _open_opportunities(db: Session):
    return db.query(Opportunity).filter(
        or_(Opportunity.deadline.is_(None), Opportunity.deadline >= date.today())
    )


def _month_series(applications: list[Application]) -> list[dict]:
    today = date.today().replace(day=1)
    months: list[tuple[int, int]] = []
    year, month = today.year, today.month
    for _ in range(6):
        months.append((year, month))
        month -= 1
        if month == 0:
            month = 12
            year -= 1
    months.reverse()
    counts = Counter()
    for application in applications:
        reference = application.applied_on or application.created_at.date()
        counts[(reference.year, reference.month)] += 1
    return [
        {
            "month": datetime(y, m, 1).strftime("%b"),
            "count": counts.get((y, m), 0),
        }
        for y, m in months
    ]


def _weekly_series(applications: list[Application], matches: list[JobMatch]) -> list[dict]:
    today = date.today()
    days = [today - timedelta(days=offset) for offset in range(6, -1, -1)]
    app_counts = Counter(app.created_at.date() for app in applications)
    match_counts = Counter(match.computed_at.date() for match in matches if match.computed_at)
    return [
        {
            "day": day.strftime("%a"),
            "date": day.isoformat(),
            "applications": app_counts.get(day, 0),
            "matches": match_counts.get(day, 0),
        }
        for day in days
    ]


@router.get("")
def dashboard(user=Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    profile = ensure_profile(db, user)
    opportunities = _open_opportunities(db).all()
    matches = db.query(JobMatch).filter(JobMatch.user_id == user.id).all()
    if not matches and opportunities:
        try:
            matches = analyze_profile(db, profile, opportunities[:200])
        except Exception:
            db.rollback()
            matches = []

    match_by_opportunity = {match.opportunity_id: match for match in matches}
    opportunity_by_id = {row.id: row for row in opportunities}
    saved_rows = db.query(SavedJob).filter(SavedJob.user_id == user.id).all()
    saved_ids = {row.opportunity_id for row in saved_rows}
    applications = db.query(Application).filter(Application.user_id == user.id).all()
    notifications = (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .limit(6)
        .all()
    )
    unread_count = (
        db.query(Notification)
        .filter(Notification.user_id == user.id, Notification.read_at.is_(None))
        .count()
    )
    sync_deadline_reminders(db, user.id)
    weights = load_weights(db, profile.id)

    match_cards = []
    for match in matches:
        opportunity = opportunity_by_id.get(match.opportunity_id)
        if opportunity is None:
            continue
        match_cards.append((match, opportunity))
    match_cards.sort(
        key=lambda pair: (
            ELIGIBILITY_RANK.get(pair[0].eligibility, 4),
            -pair[0].relevance_score,
        )
    )

    recommended = [
        serialize_opportunity(
            opportunity, saved=opportunity.id in saved_ids, match=match
        )
        for match, opportunity in match_cards[:6]
    ]
    latest = (
        _open_opportunities(db)
        .order_by(Opportunity.created_at.desc())
        .limit(6)
        .all()
    )
    internships = (
        _open_opportunities(db)
        .filter(Opportunity.category == "internships")
        .order_by(Opportunity.deadline.asc().nulls_last())
        .limit(4)
        .all()
    )
    government = (
        _open_opportunities(db)
        .filter(Opportunity.category == "government")
        .order_by(Opportunity.deadline.asc().nulls_last())
        .limit(4)
        .all()
    )
    banking = (
        _open_opportunities(db)
        .filter(Opportunity.category == "banking")
        .order_by(Opportunity.deadline.asc().nulls_last())
        .limit(4)
        .all()
    )
    deadlines = (
        _open_opportunities(db)
        .filter(Opportunity.deadline.isnot(None))
        .order_by(Opportunity.deadline.asc())
        .limit(6)
        .all()
    )

    status_counts = Counter(app.status for app in applications)
    category_counts = Counter(opportunity.category for opportunity in opportunities)
    eligible_count = sum(1 for match in matches if match.eligibility == "eligible")
    possibly_count = sum(1 for match in matches if match.eligibility == "possibly_eligible")

    user_skill_rows = []
    for name in (profile.skills or []):
        user_skill_rows.append({"name": name, "level": 3, "source": "profile"})
    skill_analysis = user_skill_rows[:8]

    suggestions: list[str] = []
    leaves = profile_leaves(profile)
    if leaves:
        suggestions.append(f"Complete your profile: add {', '.join(leaves[:3])} to improve match quality.")
    if opportunities and all(opportunity.is_demo for opportunity in opportunities):
        suggestions.append(
            "Every opportunity currently in this workspace is DEMO data. Do not apply until you verify an official notification."
        )
    if match_cards:
        top_match, top_opportunity = match_cards[0]
        if top_match.missing_skills:
            suggestions.append(
                f"Close the biggest gap for {top_opportunity.title}: {', '.join(top_match.missing_skills[:3])}."
            )
        if top_match.eligibility == "insufficient_information":
            suggestions.append("Add your graduation year and qualification so eligibility can be assessed.")
    if saved_rows:
        saved_with_deadline = [row for row in saved_rows if row.opportunity_id in opportunity_by_id and opportunity_by_id[row.opportunity_id].deadline]
        if saved_with_deadline:
            suggestions.append("Review saved opportunities with deadlines this week and prepare applications early.")
    if not applications:
        suggestions.append("Track your first target role in Applications so reminders and progress charts start working.")
    if not suggestions:
        suggestions.append("Run a fresh match analysis and review the highest-scoring eligible roles this week.")

    demo_present = any(opportunity.is_demo for opportunity in opportunities)
    latest_payload = [
        serialize_opportunity(
            opportunity,
            saved=opportunity.id in saved_ids,
            match=match_by_opportunity.get(opportunity.id),
        )
        for opportunity in latest
    ]

    return {
        "greeting_name": profile.full_name or (profile.email.split("@")[0] if profile.email else "there"),
        "stats": {
            "matched_opportunities": len(matches),
            "eligible_opportunities": eligible_count,
            "possibly_eligible": possibly_count,
            "saved_jobs": len(saved_rows),
            "applications": len(applications),
            "interviews": status_counts.get("interview", 0),
            "profile_completion": profile.profile_completion,
            "skills_identified": len(profile.skills or []),
        },
        "charts": {
            "applications_over_time": _month_series(applications),
            "categories": [
                {"name": key.replace("_", " ").title(), "key": key, "value": category_counts.get(key, 0)}
                for key in ("it_jobs", "internships", "government", "banking")
            ],
            "skills_analysis": skill_analysis,
            "application_status": [
                {"name": key.replace("_", " ").title(), "key": key, "value": status_counts.get(key, 0)}
                for key in (
                    "interested", "saved", "preparing", "applied", "assessment",
                    "interview", "selected", "rejected", "withdrawn",
                )
            ],
            "weekly_activity": _weekly_series(applications, matches),
        },
        "recommended": recommended,
        "latest": latest_payload,
        "internships": [serialize_opportunity(row, saved=row.id in saved_ids) for row in internships],
        "government": [serialize_opportunity(row, saved=row.id in saved_ids) for row in government],
        "banking": [serialize_opportunity(row, saved=row.id in saved_ids) for row in banking],
        "deadlines": [serialize_opportunity(row, saved=row.id in saved_ids) for row in deadlines],
        "notifications": notifications,
        "unread_notifications": unread_count,
        "ai_suggestions": suggestions[:5],
        "weights": weights,
        "demo_data_present": demo_present,
        "integrations": {
            "gemini_configured": bool(__import__("app.config", fromlist=["settings"]).settings.gemini_configured),
        },
        "generated_at": datetime.now(timezone.utc),
    }
