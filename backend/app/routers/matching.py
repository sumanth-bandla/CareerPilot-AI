"""Profile-to-opportunity matching endpoints."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import ensure_profile, get_current_user
from ..models import JobMatch, Opportunity
from ..schemas import MatchAnalyzeRequest
from ..serializers import serialize_match, serialize_opportunity
from ..services.matching import analyze_profile, load_weights

router = APIRouter(prefix="/matching", tags=["matching"])


@router.post("/analyze")
def analyze(
    payload: MatchAnalyzeRequest,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    profile = ensure_profile(db, user)
    query = db.query(Opportunity)
    if payload.opportunity_ids:
        query = query.filter(Opportunity.id.in_(payload.opportunity_ids[:300]))
    else:
        query = query.filter(
            or_(Opportunity.deadline.is_(None), Opportunity.deadline >= date.today())
        )
    opportunities = query.limit(300).all()
    if not opportunities:
        raise HTTPException(status_code=404, detail="No opportunities available to analyze.")
    matches = analyze_profile(db, profile, opportunities)
    opportunity_map = {row.id: row for row in opportunities}
    items = []
    for match in matches:
        opportunity = opportunity_map.get(match.opportunity_id)
        if opportunity is None:
            continue
        items.append(
            {
                "match": serialize_match(match),
                "opportunity": serialize_opportunity(opportunity),
            }
        )
    items.sort(key=lambda item: (-item["match"]["relevance_score"], item["match"]["eligibility"]))
    summary = _summary(matches)
    return {
        "items": items,
        "summary": summary,
        "demo_data_present": any(row.is_demo for row in opportunities),
        "weights": load_weights(db, profile.id),
    }


@router.get("/results")
def results(
    eligibility: str | None = Query(default=None),
    category: str | None = Query(default=None),
    min_score: int | None = Query(default=None, ge=0, le=100),
    limit: int = Query(default=50, ge=1, le=200),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    query = (
        db.query(JobMatch, Opportunity)
        .join(Opportunity, Opportunity.id == JobMatch.opportunity_id)
        .filter(JobMatch.user_id == user.id)
    )
    if eligibility:
        query = query.filter(JobMatch.eligibility.in_([item.strip() for item in eligibility.split(",") if item.strip()]))
    if category:
        query = query.filter(Opportunity.category.in_([item.strip() for item in category.split(",") if item.strip()]))
    if min_score is not None:
        query = query.filter(JobMatch.relevance_score >= min_score)
    rows = query.order_by(JobMatch.relevance_score.desc()).limit(limit).all()
    items = [
        {
            "match": serialize_match(match),
            "opportunity": serialize_opportunity(opportunity),
        }
        for match, opportunity in rows
    ]
    return {
        "items": items,
        "summary": _summary([match for match, _ in rows]),
        "demo_data_present": any(opportunity.is_demo for _, opportunity in rows),
    }


def _summary(matches: list[JobMatch]) -> dict:
    total = len(matches)
    counts = {"eligible": 0, "possibly_eligible": 0, "not_eligible": 0, "insufficient_information": 0}
    for match in matches:
        if match.eligibility in counts:
            counts[match.eligibility] += 1
    return {
        "total": total,
        "eligible": counts["eligible"],
        "possibly_eligible": counts["possibly_eligible"],
        "not_eligible": counts["not_eligible"],
        "insufficient_information": counts["insufficient_information"],
        "average_score": round(sum(match.relevance_score for match in matches) / total, 1) if total else 0,
        "best_score": max((match.relevance_score for match in matches), default=0),
    }
