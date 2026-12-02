"""Serializers keeping API payloads consistent across routers."""

from __future__ import annotations

from sqlalchemy.orm import Session

from .models import JobMatch, Opportunity, Profile, SavedJob

DEMO_NOTICE = "This is clearly-labelled demo data. It is not a live verified vacancy."


def serialize_match(match: JobMatch | None) -> dict | None:
    if match is None:
        return None
    return {
        "opportunity_id": match.opportunity_id,
        "eligibility": match.eligibility,
        "relevance_score": match.relevance_score,
        "score_breakdown": match.score_breakdown or {},
        "matching_skills": match.matching_skills or [],
        "missing_skills": match.missing_skills or [],
        "explanation": match.explanation,
        "next_steps": match.next_steps or [],
        "computed_at": match.computed_at,
    }


def serialize_opportunity(
    opportunity: Opportunity,
    *,
    saved: bool = False,
    match: JobMatch | None = None,
) -> dict:
    payload = {column.name: getattr(opportunity, column.name) for column in Opportunity.__table__.columns}
    payload.pop("source_id", None)
    payload["is_saved"] = saved
    payload["match"] = serialize_match(match)
    if opportunity.is_demo:
        payload["description"] = (opportunity.description or "").strip()
    return payload


def match_map(db: Session, user_id: str, opportunity_ids: list[str]) -> dict[str, JobMatch]:
    if not opportunity_ids:
        return {}
    rows = (
        db.query(JobMatch)
        .filter(JobMatch.user_id == user_id, JobMatch.opportunity_id.in_(opportunity_ids))
        .all()
    )
    return {row.opportunity_id: row for row in rows}


def saved_ids(db: Session, user_id: str) -> set[str]:
    return {
        row.opportunity_id
        for row in db.query(SavedJob.opportunity_id).filter(SavedJob.user_id == user_id).all()
    }


def serialize_profile(profile: Profile) -> dict:
    return {
        **{column.name: getattr(profile, column.name) for column in Profile.__table__.columns},
        "projects": [
            {
                "id": project.id,
                "title": project.title,
                "description": project.description,
                "tech_stack": project.tech_stack or [],
                "link": project.link,
                "start_date": project.start_date,
                "end_date": project.end_date,
            }
            for project in profile.projects
        ],
        "experiences": [
            {
                "id": experience.id,
                "company": experience.company,
                "role": experience.role,
                "description": experience.description,
                "start_date": experience.start_date,
                "end_date": experience.end_date,
                "is_internship": experience.is_internship,
            }
            for experience in profile.experiences
        ],
        "certifications": [
            {
                "id": certification.id,
                "name": certification.name,
                "issuer": certification.issuer,
                "issue_date": certification.issue_date,
                "credential_url": certification.credential_url,
            }
            for certification in profile.certifications
        ],
    }
