"""Generates personalised, free-first learning roadmaps."""

from __future__ import annotations

import re
from typing import Any

from ..catalog import LEARNING_RESOURCES, ROLE_SKILLS
from ..models import Profile

PLAN_TEMPLATES = {
    30: {"label": "30-minute focus", "structure": "20 min lesson + 10 min recall/practice"},
    60: {"label": "60-minute builder", "structure": "30 min lesson + 20 min practice + 10 min notes"},
    90: {"label": "90-minute deep work", "structure": "40 min lesson + 35 min project task + 15 min review"},
}


def _slug(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def role_skills(target_role: str | None, profile: Profile) -> tuple[str, list[str]]:
    role = (target_role or (profile.preferred_roles or [None])[0] or "software developer").strip()
    key = role.lower()
    skills = ROLE_SKILLS.get("default", [])
    for role_key, mapped in ROLE_SKILLS.items():
        if role_key in key or key in role_key:
            skills = mapped
            break
    return role, skills


def _phase_for(index: int, total: int) -> str:
    if index < max(2, total // 4):
        return "Phase 1 · Foundations"
    if index < max(4, (total * 3) // 4):
        return "Phase 2 · Core skills"
    return "Phase 3 · Projects & interviews"


def generate_roadmap(profile: Profile, target_role: str | None, daily_minutes: int) -> dict[str, Any]:
    role, skills = role_skills(target_role, profile)
    known = {s.lower() for s in (profile.skills or []) + (profile.programming_languages or []) + (profile.tools or [])}
    items: list[dict[str, Any]] = []
    phases: dict[str, list[dict[str, Any]]] = {}

    for skill in skills:
        level = 3 if skill.lower() in known else 1
        index = len(items)
        phase = _phase_for(index, len(skills) + 3)
        item = {
            "id": f"{_slug(skill)}-{index}",
            "skill": skill,
            "title": f"{skill}: build working proficiency",
            "description": (
                "Refresh and evidence this skill with a small deliverable."
                if level >= 3
                else "Start from fundamentals, practise daily and produce visible evidence."
            ),
            "current_level": level,
            "target_level": 4,
            "minutes": daily_minutes,
            "resources": LEARNING_RESOURCES.get(skill, [
                {"title": f"Search free {skill} tutorials on freeCodeCamp", "url": "https://www.freecodecamp.org/news/", "free": True}
            ]),
        }
        items.append(item)
        phases.setdefault(phase, []).append(item)

    project_one = {
        "id": "project-portfolio-1",
        "skill": "Portfolio",
        "title": f"Portfolio project: {role} mini-case study",
        "description": (
            "Create a small end-to-end artefact using the role's core skills. Document the problem, "
            "your process, measurable results and a public repository link. Use only real work."
        ),
        "current_level": 1,
        "target_level": 4,
        "minutes": daily_minutes * 2,
        "resources": [
            {"title": "GitHub Skills", "url": "https://skills.github.com/", "free": True},
            {"title": "Kaggle datasets", "url": "https://www.kaggle.com/datasets", "free": True},
        ],
    }
    phase = "Phase 3 · Projects & interviews"
    items.append(project_one)
    phases.setdefault(phase, []).append(project_one)

    interview = {
        "id": "interview-sprint",
        "skill": "Interview Preparation",
        "title": "Interview sprint: STAR stories + role questions",
        "description": (
            "Prepare six STAR stories from genuine projects, practise two mock interviews and build "
            "a one-page role-specific resume with verified facts only."
        ),
        "current_level": 1,
        "target_level": 4,
        "minutes": daily_minutes,
        "resources": LEARNING_RESOURCES["Interview Preparation"],
    }
    items.append(interview)
    phases.setdefault(phase, []).append(interview)

    return {
        "target_role": role,
        "daily_minutes": daily_minutes,
        "daily_plan": PLAN_TEMPLATES[daily_minutes],
        "weeks": max(4, min(16, len(items) * daily_minutes // 180)),
        "total_items": len(items),
        "phases": [{"title": title, "items": phase_items} for title, phase_items in phases.items()],
        "recommended_projects": [project_one["title"]],
        "notes": [
            "Resources are free unless marked otherwise; verify availability in your region.",
            "This roadmap is a study guide, not a guarantee of eligibility or employment.",
            "Keep every resume claim verifiable — never add skills or experience you do not have.",
        ],
    }
