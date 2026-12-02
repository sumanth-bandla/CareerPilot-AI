"""Saved opportunity endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import JobMatch, Opportunity, SavedJob
from ..serializers import serialize_opportunity
from ..services.notifications import notify

router = APIRouter(prefix="/saved-jobs", tags=["saved jobs"])


@router.get("")
def list_saved(user=Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    rows = (
        db.query(SavedJob, Opportunity)
        .join(Opportunity, Opportunity.id == SavedJob.opportunity_id)
        .filter(SavedJob.user_id == user.id)
        .order_by(SavedJob.created_at.desc())
        .all()
    )
    matches = {
        match.opportunity_id: match
        for match in db.query(JobMatch).filter(JobMatch.user_id == user.id).all()
    }
    return {
        "items": [
            {
                "id": saved.id,
                "created_at": saved.created_at,
                "opportunity": serialize_opportunity(
                    opportunity, saved=True, match=matches.get(opportunity.id)
                ),
            }
            for saved, opportunity in rows
        ],
        "total": len(rows),
    }


@router.post("/{opportunity_id}")
def save_job(opportunity_id: str, user=Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    opportunity = db.get(Opportunity, opportunity_id)
    if opportunity is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Opportunity not found.")
    existing = (
        db.query(SavedJob)
        .filter(SavedJob.user_id == user.id, SavedJob.opportunity_id == opportunity_id)
        .first()
    )
    if existing is None:
        existing = SavedJob(user_id=user.id, opportunity_id=opportunity_id)
        db.add(existing)
        notify(
            db,
            user.id,
            "saved_job",
            f"Saved: {opportunity.title}",
            "Set a reminder before the application deadline.",
            f"/opportunities/{opportunity.id}",
            commit=False,
        )
        db.commit()
        db.refresh(existing)
    return {"saved": True, "id": existing.id}


@router.delete("/{opportunity_id}")
def unsave_job(opportunity_id: str, user=Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    row = (
        db.query(SavedJob)
        .filter(SavedJob.user_id == user.id, SavedJob.opportunity_id == opportunity_id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Saved job not found.")
    db.delete(row)
    db.commit()
    return {"saved": False}
