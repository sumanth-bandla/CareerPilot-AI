"""Skill catalogue, user skills, gap analysis and learning roadmaps."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..catalog import ROLE_SKILLS, SKILL_CATALOG
from ..database import get_db
from ..deps import ensure_profile, get_current_user
from ..models import LearningProgress, LearningRoadmap, Skill, UserSkill
from ..schemas import ProgressRequest, RoadmapRequest, UserSkillCreate
from ..services.roadmap import generate_roadmap, role_skills
from ..utils import utcnow

router = APIRouter(prefix="/skills", tags=["skills"])


def _all_plan_items(plan: dict) -> list[dict]:
    items: list[dict] = []
    for phase in plan.get("phases", []):
        items.extend(phase.get("items", []))
    return items


def _roadmap_payload(roadmap: LearningRoadmap, progress_rows: list[LearningProgress]) -> dict:
    plan = roadmap.plan or {}
    items = _all_plan_items(plan)
    completed_ids = {row.item_id for row in progress_rows if row.completed}
    percent = round((len([item for item in items if item["id"] in completed_ids]) / len(items)) * 100) if items else 0
    return {
        "id": roadmap.id,
        "target_role": roadmap.target_role,
        "daily_minutes": roadmap.daily_minutes,
        "plan": plan,
        "progress_percent": percent,
        "completed_item_ids": sorted(completed_ids),
        "created_at": roadmap.created_at,
        "updated_at": roadmap.updated_at,
    }


def _latest_roadmap(db: Session, user_id: str) -> LearningRoadmap | None:
    return (
        db.query(LearningRoadmap)
        .filter(LearningRoadmap.user_id == user_id)
        .order_by(LearningRoadmap.updated_at.desc())
        .first()
    )


@router.get("")
def get_skills(
    target_role: str | None = Query(default=None, max_length=150),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    profile = ensure_profile(db, user)
    catalog = db.query(Skill).order_by(Skill.category, Skill.name).all()
    user_skills = (
        db.query(UserSkill)
        .filter(UserSkill.user_id == user.id)
        .order_by(UserSkill.created_at.desc())
        .all()
    )
    owned_names = {row.skill.name.lower() for row in user_skills if row.skill}
    profile_names = {
        item.lower()
        for item in (profile.skills or []) + (profile.programming_languages or []) + (profile.tools or [])
    }
    role, required = role_skills(target_role, profile)
    gaps = [name for name in required if name.lower() not in owned_names and name.lower() not in profile_names]
    roadmap = _latest_roadmap(db, user.id)
    progress_rows = (
        db.query(LearningProgress).filter(LearningProgress.user_id == user.id).all()
        if roadmap
        else []
    )
    return {
        "catalog": [
            {"id": skill.id, "name": skill.name, "category": skill.category, "description": skill.description}
            for skill in catalog
        ],
        "user_skills": [
            {
                "id": row.id,
                "skill_id": row.skill_id,
                "proficiency": row.proficiency,
                "target_proficiency": row.target_proficiency,
                "skill": {
                    "id": row.skill.id,
                    "name": row.skill.name,
                    "category": row.skill.category,
                    "description": row.skill.description,
                }
                if row.skill
                else None,
            }
            for row in user_skills
        ],
        "target_role": role,
        "required_skills": required,
        "gaps": gaps,
        "roadmap": _roadmap_payload(roadmap, progress_rows) if roadmap else None,
        "daily_options": [30, 60, 90],
        "role_skill_map": list(ROLE_SKILLS.keys()),
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def add_skill(
    payload: UserSkillCreate,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    profile = ensure_profile(db, user)
    skill = None
    if payload.skill_id:
        skill = db.get(Skill, payload.skill_id)
    elif payload.name:
        skill = db.query(Skill).filter(Skill.name.ilike(payload.name.strip())).first()
        if skill is None:
            skill = Skill(name=payload.name.strip()[:100], category="custom")
            db.add(skill)
            db.flush()
    if skill is None:
        raise HTTPException(status_code=422, detail="Provide a valid skill_id or skill name.")

    existing = (
        db.query(UserSkill)
        .filter(UserSkill.user_id == user.id, UserSkill.skill_id == skill.id)
        .first()
    )
    if existing:
        existing.proficiency = payload.proficiency
        existing.target_proficiency = payload.target_proficiency
        row = existing
    else:
        row = UserSkill(
            user_id=user.id,
            skill_id=skill.id,
            proficiency=payload.proficiency,
            target_proficiency=payload.target_proficiency,
        )
        db.add(row)
    if skill.name not in (profile.skills or []):
        profile.skills = list(profile.skills or []) + [skill.name]
    db.commit()
    db.refresh(row)
    return {
        "id": row.id,
        "skill_id": row.skill_id,
        "proficiency": row.proficiency,
        "target_proficiency": row.target_proficiency,
        "skill": {"id": skill.id, "name": skill.name, "category": skill.category},
    }


@router.delete("/{user_skill_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def remove_skill(
    user_skill_id: str,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    row = (
        db.query(UserSkill)
        .filter(UserSkill.id == user_skill_id, UserSkill.user_id == user.id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Skill not found.")
    db.delete(row)
    db.commit()


@router.get("/roadmap")
def get_roadmap(
    target_role: str | None = Query(default=None, max_length=150),
    daily_minutes: int = Query(default=60),
    refresh: bool = False,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    profile = ensure_profile(db, user)
    roadmap = _latest_roadmap(db, user.id)
    if roadmap and not refresh and (target_role is None or roadmap.target_role.lower() == target_role.lower()):
        progress_rows = db.query(LearningProgress).filter(LearningProgress.user_id == user.id).all()
        return _roadmap_payload(roadmap, progress_rows)
    minutes = daily_minutes if daily_minutes in (30, 60, 90) else 60
    plan = generate_roadmap(profile, target_role, minutes)
    roadmap = LearningRoadmap(
        user_id=user.id,
        target_role=plan["target_role"],
        daily_minutes=minutes,
        plan=plan,
    )
    db.add(roadmap)
    db.commit()
    db.refresh(roadmap)
    return _roadmap_payload(roadmap, [])


@router.post("/roadmap")
def create_roadmap(
    payload: RoadmapRequest,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    profile = ensure_profile(db, user)
    plan = generate_roadmap(profile, payload.target_role, payload.daily_minutes)
    roadmap = LearningRoadmap(
        user_id=user.id,
        target_role=plan["target_role"],
        daily_minutes=payload.daily_minutes,
        plan=plan,
    )
    db.add(roadmap)
    db.commit()
    db.refresh(roadmap)
    return _roadmap_payload(roadmap, [])


@router.put("/roadmap/progress")
def update_progress(
    payload: ProgressRequest,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    roadmap = _latest_roadmap(db, user.id)
    if roadmap is None:
        raise HTTPException(status_code=404, detail="Generate a roadmap first.")
    valid_ids = {item["id"] for item in _all_plan_items(roadmap.plan or {})}
    if payload.item_id not in valid_ids:
        raise HTTPException(status_code=404, detail="Roadmap item not found.")
    row = (
        db.query(LearningProgress)
        .filter(
            LearningProgress.user_id == user.id,
            LearningProgress.roadmap_id == roadmap.id,
            LearningProgress.item_id == payload.item_id,
        )
        .first()
    )
    if row is None:
        row = LearningProgress(
            user_id=user.id,
            roadmap_id=roadmap.id,
            item_id=payload.item_id,
            completed=payload.completed,
            completed_at=utcnow() if payload.completed else None,
        )
        db.add(row)
    else:
        row.completed = payload.completed
        row.completed_at = utcnow() if payload.completed else None
    roadmap.updated_at = utcnow()
    db.commit()
    db.refresh(roadmap)
    progress_rows = db.query(LearningProgress).filter(LearningProgress.user_id == user.id).all()
    return _roadmap_payload(roadmap, progress_rows)
