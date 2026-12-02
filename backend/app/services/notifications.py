"""Notification helpers shared by routers and background-style jobs."""

from __future__ import annotations

from sqlalchemy.orm import Session

from ..models import Notification


def notify(
    db: Session,
    user_id: str,
    type_: str,
    title: str,
    body: str | None = None,
    link: str | None = None,
    commit: bool = True,
) -> Notification:
    item = Notification(
        user_id=user_id,
        type=type_,
        title=title[:250],
        body=body,
        link=link,
    )
    db.add(item)
    if commit:
        db.commit()
        db.refresh(item)
    return item


def sync_deadline_reminders(db: Session, user_id: str) -> int:
    """Create deduplicated reminders for saved jobs closing within 7 days."""
    from datetime import date, timedelta

    from ..models import Opportunity, SavedJob

    window_end = date.today() + timedelta(days=7)
    saved = (
        db.query(Opportunity)
        .join(SavedJob, SavedJob.opportunity_id == Opportunity.id)
        .filter(
            SavedJob.user_id == user_id,
            Opportunity.deadline.isnot(None),
            Opportunity.deadline >= date.today(),
            Opportunity.deadline <= window_end,
        )
        .all()
    )
    created = 0
    for opportunity in saved:
        marker = f"Deadline approaching: {opportunity.title}"
        exists = (
            db.query(Notification)
            .filter(
                Notification.user_id == user_id,
                Notification.type == "deadline",
                Notification.title == marker[:250],
            )
            .first()
        )
        if not exists:
            notify(
                db,
                user_id,
                "deadline",
                marker,
                f"Application closes on {opportunity.deadline}. Verify details on the official source.",
                f"/opportunities/{opportunity.id}",
                commit=False,
            )
            created += 1
    if created:
        db.commit()
    return created
