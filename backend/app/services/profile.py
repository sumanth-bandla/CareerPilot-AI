"""Profile completion and normalisation helpers."""

from __future__ import annotations

from ..models import Profile

WEIGHTED_FIELDS: list[tuple[str, int]] = [
    ("full_name", 8),
    ("email", 4),
    ("phone", 2),
    ("education_qualification", 8),
    ("degree", 6),
    ("specialization", 5),
    ("college_name", 5),
    ("graduation_year", 8),
    ("cgpa", 4),
    ("skills", 10),
    ("programming_languages", 6),
    ("tools", 5),
    ("projects", 10),
    ("internship_experience", 6),
    ("preferred_roles", 5),
    ("preferred_locations", 4),
    ("work_mode", 2),
    ("preferred_industries", 2),
]


def compute_profile_completion(profile: Profile) -> int:
    earned = 0
    total = sum(weight for _, weight in WEIGHTED_FIELDS)
    for field, weight in WEIGHTED_FIELDS:
        value = getattr(profile, field, None)
        if field == "projects":
            if value:
                earned += weight
        elif isinstance(value, list):
            if value:
                earned += weight
        elif value not in (None, "", 0):
            earned += weight
    return int(round((earned / total) * 100)) if total else 0


def profile_leaves(profile: Profile) -> list[str]:
    """Return human-readable missing details for coaching prompts."""
    missing: list[str] = []
    if not profile.full_name:
        missing.append("full name")
    if not profile.education_qualification:
        missing.append("education qualification")
    if not profile.graduation_year:
        missing.append("graduation year")
    if not profile.skills:
        missing.append("skills")
    if not profile.preferred_roles:
        missing.append("preferred roles")
    if not profile.projects:
        missing.append("projects")
    return missing
