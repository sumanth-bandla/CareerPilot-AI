"""Application tracker CRUD with ownership enforcement."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Application, Opportunity
from ..schemas import ApplicationCreate, ApplicationListResponse, ApplicationOut, ApplicationUpdate
from ..services.notifications import notify

router = APIRouter(prefix="/applications", tags=["applications"])

STATUS_LABELS = {
    "interested": "Interested",
    "saved": "Saved",
    "preparing": "Preparing",
    "applied": "Applied",
    "assessment": "Assessment",
    "interview": "Interview",
    "selected": "Selected",
    "rejected": "Rejected",
    "withdrawn": "Withdrawn",
}


def _owned(db: Session, user_id: str, application_id: str) -> Application:
    application = (
        db.query(Application)
        .filter(Application.id == application_id, Application.user_id == user_id)
        .first()
    )
    if application is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    return application


@router.get("/summary")
def summary(user=Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    rows = db.query(Application).filter(Application.user_id == user.id).all()
    counts = {key: 0 for key in STATUS_LABELS}
    for row in rows:
        counts[row.status] = counts.get(row.status, 0) + 1
    upcoming = [
        row
        for row in rows
        if row.interview_date and row.interview_date.date() >= date.today()
    ]
    return {
        "total": len(rows),
        "by_status": counts,
        "interviews": counts.get("interview", 0),
        "offers": counts.get("selected", 0),
        "active": sum(
            counts.get(key, 0) for key in ("interested", "saved", "preparing", "applied", "assessment", "interview")
        ),
        "upcoming_interviews": len(upcoming),
    }


@router.get("", response_model=ApplicationListResponse)
def list_applications(
    status_filter: str | None = Query(default=None, alias="status"),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    query = db.query(Application).filter(Application.user_id == user.id)
    if status_filter:
        wanted = [item.strip() for item in status_filter.split(",") if item.strip()]
        query = query.filter(Application.status.in_(wanted))
    rows = query.order_by(Application.updated_at.desc()).all()
    return {"items": rows, "total": len(rows), "statuses": STATUS_LABELS}


@router.post("", status_code=status.HTTP_201_CREATED, response_model=ApplicationOut)
def create_application(
    payload: ApplicationCreate,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Application:
    if payload.opportunity_id:
        opportunity = db.get(Opportunity, payload.opportunity_id)
        if opportunity is None:
            raise HTTPException(status_code=404, detail="Linked opportunity not found.")
    application = Application(user_id=user.id, **payload.model_dump())
    db.add(application)
    notify(
        db,
        user.id,
        "application",
        f"Application added: {application.role}",
        f"Status: {STATUS_LABELS.get(application.status, application.status)} at {application.company}.",
        "/applications",
        commit=False,
    )
    db.commit()
    db.refresh(application)
    return application


@router.get("/{application_id}", response_model=ApplicationOut)
def get_application(
    application_id: str,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Application:
    return _owned(db, user.id, application_id)


@router.put("/{application_id}", response_model=ApplicationOut)
def update_application(
    application_id: str,
    payload: ApplicationUpdate,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Application:
    application = _owned(db, user.id, application_id)
    previous_status = application.status
    for field, value in payload.model_dump(exclude_unset=True).items():
        if field in {"company", "role", "status"} and value is None:
            continue
        setattr(application, field, value)
    if application.status != previous_status:
        notify(
            db,
            user.id,
            "application_status",
            f"{application.role}: {STATUS_LABELS.get(application.status, application.status)}",
            f"Status updated from {STATUS_LABELS.get(previous_status, previous_status)} at {application.company}.",
            "/applications",
            commit=False,
        )
    db.commit()
    db.refresh(application)
    return application


@router.delete("/{application_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def delete_application(
    application_id: str,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    application = _owned(db, user.id, application_id)
    db.delete(application)
    db.commit()
