"""In-app notifications and reminder synchronisation."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Notification
from ..schemas import NotificationListResponse, NotificationOut
from ..services.notifications import sync_deadline_reminders
from ..utils import utcnow

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=NotificationListResponse)
def list_notifications(
    unread_only: bool = False,
    limit: int = Query(default=50, ge=1, le=100),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    sync_deadline_reminders(db, user.id)
    query = db.query(Notification).filter(Notification.user_id == user.id)
    unread_count = query.filter(Notification.read_at.is_(None)).count()
    if unread_only:
        query = query.filter(Notification.read_at.is_(None))
    rows = query.order_by(Notification.created_at.desc()).limit(limit).all()
    return {
        "items": rows,
        "unread_count": unread_count,
        "total": len(rows),
    }


@router.put("/read-all")
def mark_all_read(user=Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    updated = (
        db.query(Notification)
        .filter(Notification.user_id == user.id, Notification.read_at.is_(None))
        .update({Notification.read_at: utcnow()}, synchronize_session=False)
    )
    db.commit()
    return {"updated": updated, "unread_count": 0}


@router.put("/{notification_id}/read", response_model=NotificationOut)
def mark_read(
    notification_id: str,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Notification:
    row = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.user_id == user.id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    if row.read_at is None:
        row.read_at = utcnow()
        db.commit()
        db.refresh(row)
    return row


@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def delete_notification(
    notification_id: str,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    row = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.user_id == user.id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Notification not found.")
    db.delete(row)
    db.commit()
