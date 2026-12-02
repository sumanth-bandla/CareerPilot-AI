"""Opportunity discovery, filtering, detail and recommendation endpoints."""

from __future__ import annotations

from datetime import date
from math import ceil

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import ensure_profile, get_current_user
from ..models import EligibilityRule, JobMatch, Opportunity, OpportunitySource, SavedJob
from ..serializers import match_map, saved_ids, serialize_opportunity
from ..services.matching import DEFAULT_WEIGHTS, load_weights, score_opportunity

router = APIRouter(prefix="/opportunities", tags=["opportunities"])

VALID_CATEGORIES = {"it_jobs", "internships", "government", "banking"}
ELIGIBILITY_RANK = {
    "eligible": 0,
    "possibly_eligible": 1,
    "insufficient_information": 2,
    "not_eligible": 3,
}


def _open_filter(query, include_expired: bool):
    if not include_expired:
        return query.filter(or_(Opportunity.deadline.is_(None), Opportunity.deadline >= date.today()))
    return query


@router.get("/categories")
def categories(user=Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    open_query = _open_filter(db.query(Opportunity), False)
    category_rows = (
        open_query.with_entities(Opportunity.category, func.count(Opportunity.id))
        .group_by(Opportunity.category)
        .all()
    )
    role_rows = (
        open_query.with_entities(Opportunity.role_family, func.count(Opportunity.id))
        .group_by(Opportunity.role_family)
        .order_by(func.count(Opportunity.id).desc())
        .limit(20)
        .all()
    )
    state_rows = (
        open_query.with_entities(Opportunity.state, func.count(Opportunity.id))
        .filter(Opportunity.state.isnot(None))
        .group_by(Opportunity.state)
        .order_by(func.count(Opportunity.id).desc())
        .limit(30)
        .all()
    )
    source_rows = (
        db.query(OpportunitySource.organization, func.count(Opportunity.id))
        .outerjoin(Opportunity, Opportunity.source_id == OpportunitySource.id)
        .group_by(OpportunitySource.organization)
        .order_by(func.count(Opportunity.id).desc())
        .all()
    )
    return {
        "categories": [{"key": key, "count": count} for key, count in category_rows],
        "roles": [{"name": name, "count": count} for name, count in role_rows if name],
        "states": [{"name": name, "count": count} for name, count in state_rows if name],
        "organizations": [{"name": name, "count": count} for name, count in source_rows],
        "demo_data_present": db.query(Opportunity).filter(Opportunity.is_demo.is_(True)).count() > 0,
    }


@router.get("/sources")
def sources(user=Depends(get_current_user), db: Session = Depends(get_db)) -> list[dict]:
    rows = db.query(OpportunitySource).order_by(OpportunitySource.organization).all()
    return [
        {
            "id": row.id,
            "name": row.name,
            "organization": row.organization,
            "base_url": row.base_url,
            "source_type": row.source_type,
            "is_authorized": row.is_authorized,
            "last_synced_at": row.last_synced_at,
            "opportunity_count": db.query(Opportunity).filter(Opportunity.source_id == row.id).count(),
        }
        for row in rows
    ]


@router.get("/recommended")
def recommended(
    limit: int = Query(default=8, ge=1, le=30),
    include_demo: bool = False,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    profile = ensure_profile(db, user)
    weights = load_weights(db, profile.id)
    query = _open_filter(db.query(Opportunity), False)
    if not include_demo:
        # Demo records are still returned when no verified records exist, but the
        # response flags them so the client never presents them as live vacancies.
        pass
    opportunities = query.limit(500).all()
    if not opportunities:
        return {"items": [], "demo_data_present": False, "weights": weights}

    saved = saved_ids(db, user.id)
    scored = []
    for opportunity in opportunities:
        result = score_opportunity(profile, opportunity, weights)
        scored.append((opportunity, result))
    if not include_demo:
        verified = [row for row in scored if not row[0].is_demo]
        scored = verified or scored
    scored.sort(
        key=lambda row: (
            ELIGIBILITY_RANK.get(row[1]["eligibility"], 4),
            -row[1]["relevance_score"],
        )
    )
    items = [
        serialize_opportunity(
            opportunity,
            saved=opportunity.id in saved,
            match=JobMatch(
                user_id=profile.id,
                opportunity_id=opportunity.id,
                **{
                    "eligibility": result["eligibility"],
                    "relevance_score": result["relevance_score"],
                    "score_breakdown": result["score_breakdown"],
                    "matching_skills": result["matching_skills"],
                    "missing_skills": result["missing_skills"],
                    "explanation": result["explanation"],
                    "next_steps": result["next_steps"],
                },
            ),
        )
        for opportunity, result in scored[:limit]
    ]
    return {
        "items": items,
        "demo_data_present": any(item["is_demo"] for item in items),
        "weights": weights,
    }


@router.get("")
def list_opportunities(
    q: str | None = Query(default=None, max_length=200),
    category: str | None = Query(default=None),
    role: str | None = Query(default=None, max_length=100),
    qualification: str | None = Query(default=None, max_length=100),
    graduation_year: int | None = Query(default=None, ge=1950, le=2040),
    experience_max: float | None = Query(default=None, ge=0, le=50),
    location: str | None = Query(default=None, max_length=100),
    state: str | None = Query(default=None, max_length=100),
    work_mode: str | None = Query(default=None),
    employment_type: str | None = Query(default=None),
    salary_min: float | None = Query(default=None, ge=0),
    deadline_before: date | None = None,
    skills: str | None = Query(default=None, max_length=500),
    eligibility: str | None = Query(default=None),
    min_score: int | None = Query(default=None, ge=0, le=100),
    sort: str = Query(default="latest"),
    include_expired: bool = False,
    include_demo: bool = True,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    profile = ensure_profile(db, user)
    query = _open_filter(db.query(Opportunity), include_expired)

    if category:
        requested = {item.strip() for item in category.split(",") if item.strip()}
        invalid = requested - VALID_CATEGORIES
        if invalid:
            raise HTTPException(status_code=422, detail=f"Unknown category: {', '.join(sorted(invalid))}")
        query = query.filter(Opportunity.category.in_(requested))
    if not include_demo:
        query = query.filter(Opportunity.is_demo.is_(False))
    if q:
        pattern = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Opportunity.title.ilike(pattern),
                Opportunity.organization.ilike(pattern),
                Opportunity.description.ilike(pattern),
                Opportunity.location.ilike(pattern),
                Opportunity.role_family.ilike(pattern),
            )
        )
    if role:
        query = query.filter(Opportunity.role_family.ilike(f"%{role}%"))
    if qualification:
        query = query.filter(Opportunity.qualification.ilike(f"%{qualification}%"))
    if graduation_year:
        query = query.filter(
            or_(Opportunity.min_graduation_year.is_(None), Opportunity.min_graduation_year <= graduation_year),
            or_(Opportunity.max_graduation_year.is_(None), Opportunity.max_graduation_year >= graduation_year),
        )
    if experience_max is not None:
        query = query.filter(
            or_(Opportunity.experience_min_years.is_(None), Opportunity.experience_min_years <= experience_max)
        )
    if location:
        pattern = f"%{location}%"
        query = query.filter(or_(Opportunity.location.ilike(pattern), Opportunity.state.ilike(pattern)))
    if state:
        query = query.filter(Opportunity.state.ilike(f"%{state}%"))
    if work_mode:
        query = query.filter(Opportunity.work_mode == work_mode)
    if employment_type:
        query = query.filter(Opportunity.employment_type == employment_type)
    if salary_min is not None:
        query = query.filter(
            or_(Opportunity.salary_max.is_(None), Opportunity.salary_max >= salary_min)
        )
    if deadline_before:
        query = query.filter(Opportunity.deadline.isnot(None), Opportunity.deadline <= deadline_before)
    if sort == "latest":
        query = query.order_by(Opportunity.published_at.desc().nulls_last(), Opportunity.created_at.desc())
    else:
        query = query.order_by(Opportunity.created_at.desc())

    rows = query.limit(1000).all()
    if skills:
        wanted = [skill.strip().lower() for skill in skills.split(",") if skill.strip()]
        rows = [
            opportunity
            for opportunity in rows
            if any(
                want in {skill.lower() for skill in (opportunity.required_skills or []) + (opportunity.preferred_skills or [])}
                for want in wanted
            )
        ]

    saved = saved_ids(db, user.id)
    existing_matches = match_map(db, user.id, [opportunity.id for opportunity in rows])
    weights = load_weights(db, profile.id)
    scored_rows: list[tuple[Opportunity, dict | None]] = []

    needs_scoring = bool(eligibility or min_score is not None or sort in {"best_match", "eligibility"})
    for opportunity in rows:
        computed = None
        if needs_scoring:
            computed = score_opportunity(profile, opportunity, weights)
        scored_rows.append((opportunity, computed))

    if eligibility:
        wanted_eligibility = {item.strip() for item in eligibility.split(",") if item.strip()}
        scored_rows = [
            (opportunity, computed)
            for opportunity, computed in scored_rows
            if computed and computed["eligibility"] in wanted_eligibility
        ]
    if min_score is not None:
        scored_rows = [
            (opportunity, computed)
            for opportunity, computed in scored_rows
            if computed and computed["relevance_score"] >= min_score
        ]

    def sort_key(item: tuple[Opportunity, dict | None]):
        opportunity, computed = item
        match = existing_matches.get(opportunity.id)
        score = computed["relevance_score"] if computed else (match.relevance_score if match else 0)
        status_value = computed["eligibility"] if computed else (match.eligibility if match else "insufficient_information")
        if sort == "best_match":
            return (-score, ELIGIBILITY_RANK.get(status_value, 4), opportunity.deadline or date.max)
        if sort == "eligibility":
            return (ELIGIBILITY_RANK.get(status_value, 4), -score)
        if sort == "deadline":
            return (opportunity.deadline is None, opportunity.deadline or date.max)
        if sort == "location":
            return (opportunity.location or "zzz",)
        if sort == "salary":
            return (-(opportunity.salary_max or 0),)
        return (-(opportunity.published_at.timestamp() if opportunity.published_at else 0),)

    scored_rows.sort(key=sort_key)
    total = len(scored_rows)
    start = (page - 1) * page_size
    page_rows = scored_rows[start : start + page_size]

    items = []
    for opportunity, computed in page_rows:
        match_obj = existing_matches.get(opportunity.id)
        if computed:
            match_obj = JobMatch(
                user_id=profile.id,
                opportunity_id=opportunity.id,
                eligibility=computed["eligibility"],
                relevance_score=computed["relevance_score"],
                score_breakdown=computed["score_breakdown"],
                matching_skills=computed["matching_skills"],
                missing_skills=computed["missing_skills"],
                explanation=computed["explanation"],
                next_steps=computed["next_steps"],
            )
        items.append(
            serialize_opportunity(opportunity, saved=opportunity.id in saved, match=match_obj)
        )

    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": ceil(total / page_size) if total else 0,
        "demo_data_present": any(opportunity.is_demo for opportunity in rows),
        "weights": weights,
    }


@router.get("/{opportunity_id}")
def opportunity_detail(
    opportunity_id: str,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    opportunity = db.get(Opportunity, opportunity_id)
    if opportunity is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Opportunity not found.")
    profile = ensure_profile(db, user)
    match = (
        db.query(JobMatch)
        .filter(JobMatch.user_id == user.id, JobMatch.opportunity_id == opportunity.id)
        .first()
    )
    is_saved = (
        db.query(SavedJob)
        .filter(SavedJob.user_id == user.id, SavedJob.opportunity_id == opportunity.id)
        .first()
        is not None
    )
    payload = serialize_opportunity(opportunity, saved=is_saved, match=match)
    rules = db.query(EligibilityRule).filter(EligibilityRule.opportunity_id == opportunity.id).all()
    source = db.get(OpportunitySource, opportunity.source_id) if opportunity.source_id else None
    payload["eligibility_rules"] = [
        {
            "id": rule.id,
            "rule_type": rule.rule_type,
            "field": rule.field,
            "operator": rule.operator,
            "value": rule.value,
            "description": rule.description,
            "is_mandatory": rule.is_mandatory,
        }
        for rule in rules
    ]
    payload["source"] = (
        {
            "id": source.id,
            "name": source.name,
            "organization": source.organization,
            "base_url": source.base_url,
            "is_authorized": source.is_authorized,
        }
        if source
        else None
    )
    if match is None:
        weights = load_weights(db, profile.id)
        computed = score_opportunity(profile, opportunity, weights)
        payload["match"] = {
            "opportunity_id": opportunity.id,
            "eligibility": computed["eligibility"],
            "relevance_score": computed["relevance_score"],
            "score_breakdown": computed["score_breakdown"],
            "matching_skills": computed["matching_skills"],
            "missing_skills": computed["missing_skills"],
            "explanation": computed["explanation"],
            "next_steps": computed["next_steps"],
            "computed_at": None,
        }
    payload["scoring_weights"] = DEFAULT_WEIGHTS
    return payload
