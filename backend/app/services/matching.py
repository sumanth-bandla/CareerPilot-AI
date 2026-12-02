"""Transparent eligibility checker and relevance scoring engine."""

from __future__ import annotations

import re
from datetime import date, datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from ..models import JobMatch, Opportunity, Profile, UserPreference

DEFAULT_WEIGHTS: dict[str, float] = {
    "skills": 30,
    "education": 20,
    "projects_experience": 15,
    "role_relevance": 15,
    "location": 10,
    "graduation_year": 10,
}
WEIGHT_LABELS = {
    "skills": "Skills match",
    "education": "Education match",
    "projects_experience": "Projects & experience",
    "role_relevance": "Role relevance",
    "location": "Location preference",
    "graduation_year": "Graduation year fit",
}

QUALIFICATION_LEVELS = {
    "10th": 1, "sslc": 1, "matric": 1, "high school": 1,
    "12th": 2, "intermediate": 2, "hsc": 2, "senior secondary": 2,
    "diploma": 3, "polytechnic": 3, "iti": 2,
    "bachelor": 4, "b.tech": 4, "btech": 4, "b.e": 4, "be ": 4, "bsc": 4, "b.sc": 4,
    "bca": 4, "bcom": 4, "b.com": 4, "ba ": 4, "b.a": 4, "graduat": 4, "degree": 4,
    "master": 5, "m.tech": 5, "mtech": 5, "mba": 5, "mca": 5, "msc": 5, "m.sc": 5,
    "phd": 6, "doctor": 6,
}

ROLE_KEYWORDS: dict[str, set[str]] = {
    "data": {"data", "analyst", "analytics", "bi", "power", "tableau", "sql", "scientist", "machine"},
    "software": {"software", "developer", "engineer", "frontend", "backend", "fullstack", "full-stack", "python", "java"},
    "internship": {"intern", "trainee", "apprentice"},
    "government": {"ssc", "upsc", "railway", "government", "govt", "civil", "assistant", "clerk", "officer"},
    "banking": {"bank", "sbi", "ibps", "rbi", "clerk", "probationary", "officer"},
}


def _norm(value: str | None) -> str:
    return re.sub(r"\s+", " ", (value or "").strip().lower())


def _skill_set(values: list[str] | None) -> set[str]:
    return {_norm(value) for value in (values or []) if _norm(value)}


def qualification_level(value: str | None) -> int | None:
    text = _norm(value)
    if not text:
        return None
    best: int | None = None
    for marker, level in QUALIFICATION_LEVELS.items():
        if marker in text:
            best = level if best is None else max(best, level)
    return best


def _profile_education_level(profile: Profile) -> int | None:
    levels = [qualification_level(profile.education_qualification), qualification_level(profile.degree)]
    levels = [level for level in levels if level]
    return max(levels) if levels else None


def _experience_months(profile: Profile) -> int:
    months = 0
    for exp in profile.experiences or []:
        if exp.start_date and exp.end_date:
            try:
                start = datetime.strptime(exp.start_date[:7], "%Y-%m")
                end = datetime.strptime(exp.end_date[:7], "%Y-%m")
                months += max(0, (end.year - start.year) * 12 + end.month - start.month)
            except ValueError:
                months += 3
        elif exp.is_internship:
            months += 2
    if profile.internship_experience and not profile.experiences:
        months += 2
    return months


def _load_weights(db: Session, user_id: str) -> dict[str, float]:
    pref = db.query(UserPreference).filter(UserPreference.user_id == user_id).first()
    raw = (pref.weights if pref and pref.weights else {}) or {}
    weights: dict[str, float] = {}
    for key, default in DEFAULT_WEIGHTS.items():
        try:
            value = float(raw.get(key, default))
        except (TypeError, ValueError):
            value = default
        weights[key] = max(0.0, min(100.0, value))
    total = sum(weights.values()) or 1.0
    return {key: round(value * 100.0 / total, 2) for key, value in weights.items()}


def _education_points(profile: Profile, opportunity: Opportunity) -> tuple[float, str]:
    required_level = qualification_level(opportunity.qualification)
    user_level = _profile_education_level(profile)
    if required_level is None:
        return 60.0, "The notification does not state a machine-readable qualification, so verify the official details."
    if user_level is None:
        return 0.0, "Your qualification is not set in your profile."
    if user_level >= required_level:
        specializations = [s for s in (opportunity.degree_specializations or []) if s]
        user_spec = _norm(f"{profile.specialization or ''} {profile.degree or ''}")
        if specializations and user_spec:
            if any(_norm(item) in user_spec or user_spec in _norm(item) for item in specializations):
                return 100.0, "Your qualification and specialization both meet the stated requirement."
            return 82.0, "Your qualification level meets the requirement; confirm whether your specialization is accepted."
        return 100.0, "Your qualification level meets the stated requirement."
    return 35.0, "Your recorded qualification is below the level stated in this notification."


def _location_points(profile: Profile, opportunity: Opportunity) -> tuple[float, str]:
    locations = [item.strip().lower() for item in (profile.preferred_locations or []) if item.strip()]
    pref_mode = (profile.work_mode or "").lower()
    opp_mode = (opportunity.work_mode or "").lower()
    opp_text = f"{opportunity.location or ''} {opportunity.state or ''}".lower()
    if not locations and not pref_mode:
        return 50.0, "Add location and work-mode preferences to improve personalised ranking."
    points = 0.0
    reasons: list[str] = []
    if pref_mode and opp_mode and pref_mode == opp_mode:
        points += 45
        reasons.append(f"{opp_mode} work mode matches your preference")
    elif pref_mode and opp_mode:
        points += 15
        reasons.append(f"this role is {opp_mode}, while you prefer {pref_mode}")
    if locations:
        if any(loc in opp_text or opp_text in loc for loc in locations):
            points += 55
            reasons.append("location is in your preferred list")
        else:
            points += 10
            reasons.append("location is outside your preferred list")
    else:
        points += 30
    return min(100.0, points), "; ".join(reasons) or "Preferences recorded."


def _role_points(profile: Profile, opportunity: Opportunity) -> tuple[float, str]:
    preferences = _skill_set(profile.preferred_roles)
    title = _norm(f"{opportunity.title} {opportunity.role_family or ''}")
    if not preferences:
        return 50.0, "Add preferred roles to personalise role relevance."
    if any(pref in title or title in pref for pref in preferences):
        return 100.0, "This role directly matches one of your preferred roles."
    pref_tokens = {token for pref in preferences for token in pref.split() if len(token) > 2}
    title_tokens = set(title.split())
    overlap = pref_tokens & title_tokens
    if overlap:
        return 78.0, f"Related to your preferred roles ({', '.join(sorted(overlap))})."
    for family, keywords in ROLE_KEYWORDS.items():
        if any(keyword in title for keyword in keywords) and any(
            keyword in " ".join(preferences) for keyword in keywords
        ):
            return 65.0, "The role is in a career track related to your preferences."
    return 30.0, "This role is outside your stated role preferences."


def _skills_points(profile: Profile, opportunity: Opportunity) -> tuple[float, dict[str, Any]]:
    user_skills = _skill_set(
        (profile.skills or []) + (profile.programming_languages or []) + (profile.tools or [])
    )
    required = [s for s in (opportunity.required_skills or []) if s]
    preferred = [s for s in (opportunity.preferred_skills or []) if s]
    matching = sorted({skill for skill in required + preferred if _norm(skill) in user_skills})
    missing = sorted({skill for skill in required if _norm(skill) not in user_skills})
    if not required and not preferred:
        return 60.0, {"matching": matching, "missing": missing, "note": "No explicit skills listed; verify the official notification."}
    required_hits = [skill for skill in required if _norm(skill) in user_skills]
    preferred_hits = [skill for skill in preferred if _norm(skill) in user_skills]
    required_ratio = len(required_hits) / len(required) if required else 0.7
    preferred_ratio = len(preferred_hits) / len(preferred) if preferred else 0.7
    raw = (required_ratio * 0.75) + (preferred_ratio * 0.25) if required else preferred_ratio
    return round(raw * 100, 2), {"matching": matching, "missing": missing}


def _projects_points(profile: Profile) -> tuple[float, str]:
    projects = profile.projects or []
    months = _experience_months(profile)
    score = min(100.0, len(projects) * 22 + months * 3 + (15 if profile.internship_experience else 0))
    if not projects and not months:
        return 15.0, "No projects or experience recorded yet."
    return score, f"{len(projects)} project(s) and about {months} month(s) of experience recorded."


def _graduation_points(profile: Profile, opportunity: Opportunity) -> tuple[float, str]:
    year = profile.graduation_year
    if not year:
        return 30.0, "Graduation year is not set."
    lo, hi = opportunity.min_graduation_year, opportunity.max_graduation_year
    if lo and hi:
        if lo <= year <= hi:
            return 100.0, f"Your graduation year ({year}) falls inside the stated window ({lo}-{hi})."
        return 20.0, f"Your graduation year ({year}) is outside the stated window ({lo}-{hi})."
    if lo:
        return (100.0 if year >= lo else 35.0), f"Minimum graduation year: {lo}."
    if hi:
        return (100.0 if year <= hi else 35.0), f"Maximum graduation year: {hi}."
    return 70.0, "No graduation-year restriction is stated."


def evaluate_eligibility(profile: Profile, opportunity: Opportunity) -> tuple[str, list[str]]:
    """Return (eligibility, reasons). Mandatory checks are evaluated before scoring."""
    blockers: list[str] = []
    cautions: list[str] = []
    unknowns: list[str] = []

    if opportunity.deadline and opportunity.deadline < date.today():
        blockers.append("The application deadline stored for this opportunity has passed.")
    if not profile.education_qualification and not profile.degree:
        unknowns.append("Education qualification is missing from your profile.")
    if not profile.graduation_year:
        unknowns.append("Graduation year is missing from your profile.")

    required_level = qualification_level(opportunity.qualification)
    user_level = _profile_education_level(profile)
    if required_level and user_level and user_level < required_level:
        blockers.append(
            f"This notification requires {opportunity.qualification}; your recorded qualification is lower."
        )
    elif required_level and not user_level:
        unknowns.append("We could not compare your qualification with the stated requirement.")

    year = profile.graduation_year
    if year:
        if opportunity.min_graduation_year and year < opportunity.min_graduation_year:
            blockers.append(f"Graduation year {year} is earlier than the stated minimum {opportunity.min_graduation_year}.")
        if opportunity.max_graduation_year and year > opportunity.max_graduation_year:
            blockers.append(f"Graduation year {year} is later than the stated maximum {opportunity.max_graduation_year}.")

    if profile.cgpa is not None and opportunity.min_cgpa is not None:
        if profile.cgpa + 1e-9 < opportunity.min_cgpa:
            blockers.append(f"Your CGPA ({profile.cgpa}) is below the stated minimum ({opportunity.min_cgpa}).")

    required_exp = opportunity.experience_min_years or 0
    months = _experience_months(profile)
    if required_exp > 0 and months < required_exp * 12:
        if months == 0:
            cautions.append(
                f"The role asks for about {required_exp:g} year(s) of experience; none is recorded in your profile."
            )
        else:
            blockers.append(
                f"The role asks for about {required_exp:g} year(s) of experience; your profile shows about {months} month(s)."
            )

    specializations = [s for s in (opportunity.degree_specializations or []) if s]
    if specializations and (profile.specialization or profile.degree):
        user_spec = _norm(f"{profile.specialization or ''} {profile.degree or ''}")
        if not any(_norm(item) in user_spec or user_spec in _norm(item) for item in specializations):
            cautions.append(
                "Your specialization may not be in the listed disciplines; verify the official notification."
            )

    required = _skill_set(opportunity.required_skills)
    user_skills = _skill_set(
        (profile.skills or []) + (profile.programming_languages or []) + (profile.tools or [])
    )
    if required and len(required & user_skills) == 0:
        cautions.append("None of the listed skills appear in your profile; add relevant skills or projects.")

    if blockers:
        return "not_eligible", blockers + cautions
    if unknowns:
        return "insufficient_information", unknowns + cautions
    if cautions:
        return "possibly_eligible", cautions
    return "eligible", ["Your recorded profile meets the stated mandatory requirements."]


def score_opportunity(
    profile: Profile,
    opportunity: Opportunity,
    weights: dict[str, float] | None = None,
) -> dict[str, Any]:
    weights = weights or DEFAULT_WEIGHTS
    eligibility, eligibility_reasons = evaluate_eligibility(profile, opportunity)

    skills_score, skill_detail = _skills_points(profile, opportunity)
    education_score, education_reason = _education_points(profile, opportunity)
    project_score, project_reason = _projects_points(profile)
    role_score, role_reason = _role_points(profile, opportunity)
    location_score, location_reason = _location_points(profile, opportunity)
    graduation_score, graduation_reason = _graduation_points(profile, opportunity)

    component_scores = {
        "skills": skills_score,
        "education": education_score,
        "projects_experience": project_score,
        "role_relevance": role_score,
        "location": location_score,
        "graduation_year": graduation_score,
    }
    breakdown = {
        key: round(component_scores[key] * weights.get(key, 0) / 100, 2)
        for key in component_scores
    }
    relevance = int(round(sum(breakdown.values())))
    relevance = max(0, min(100, relevance))

    matching = skill_detail["matching"]
    missing = skill_detail["missing"]
    explanation_parts = [
        f"Eligibility: {eligibility.replace('_', ' ')}. " + " ".join(eligibility_reasons),
        education_reason,
        role_reason,
        location_reason,
        graduation_reason,
    ]
    if matching:
        explanation_parts.append(f"Matching skills: {', '.join(matching)}.")
    if missing:
        explanation_parts.append(f"Missing listed skills: {', '.join(missing)}.")

    next_steps: list[str] = []
    if eligibility == "not_eligible":
        next_steps.append("Do not apply unless the official notification confirms you are eligible.")
    if "insufficient_information" == eligibility:
        next_steps.append("Complete the missing profile fields so eligibility can be assessed.")
    if missing:
        next_steps.append(f"Build evidence for: {', '.join(missing[:4])} through projects or coursework.")
    if not profile.projects:
        next_steps.append("Add at least one project that demonstrates the role's core skills.")
    next_steps.append("Open the official source and re-check eligibility, dates, and fees before applying.")

    return {
        "eligibility": eligibility,
        "relevance_score": relevance,
        "score_breakdown": breakdown,
        "component_scores": {key: round(value, 2) for key, value in component_scores.items()},
        "matching_skills": matching,
        "missing_skills": missing,
        "explanation": " ".join(part for part in explanation_parts if part),
        "next_steps": next_steps[:5],
    }


def analyze_profile(db: Session, profile: Profile, opportunities: list[Opportunity]) -> list[JobMatch]:
    weights = _load_weights(db, profile.id)
    existing = {
        match.opportunity_id: match
        for match in db.query(JobMatch).filter(JobMatch.user_id == profile.id).all()
    }
    results: list[JobMatch] = []
    for opportunity in opportunities:
        scored = score_opportunity(profile, opportunity, weights)
        match = existing.get(opportunity.id)
        if match is None:
            match = JobMatch(user_id=profile.id, opportunity_id=opportunity.id)
            db.add(match)
        match.eligibility = scored["eligibility"]
        match.relevance_score = scored["relevance_score"]
        match.score_breakdown = scored["score_breakdown"]
        match.matching_skills = scored["matching_skills"]
        match.missing_skills = scored["missing_skills"]
        match.explanation = scored["explanation"]
        match.next_steps = scored["next_steps"]
        match.computed_at = datetime.now(timezone.utc)
        results.append(match)
    db.commit()
    for match in results:
        db.refresh(match)
    return results


def load_weights(db: Session, user_id: str) -> dict[str, float]:
    return _load_weights(db, user_id)
