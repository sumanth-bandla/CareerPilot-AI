"""CareerPilot Intelligence conversational assistant."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import ensure_profile, get_current_user
from ..models import Conversation, JobMatch, Message, Opportunity
from ..schemas import ChatRequest
from ..services.gemini import DISCLAIMER, career_reply
from ..utils import utcnow

router = APIRouter(prefix="/assistant", tags=["assistant"])


def _context_opportunities(db: Session, user_id: str) -> list[Opportunity]:
    rows = (
        db.query(Opportunity)
        .join(JobMatch, JobMatch.opportunity_id == Opportunity.id)
        .filter(JobMatch.user_id == user_id)
        .order_by(JobMatch.relevance_score.desc())
        .limit(10)
        .all()
    )
    if len(rows) < 10:
        seen = {row.id for row in rows}
        latest = (
            db.query(Opportunity)
            .filter(or_(Opportunity.deadline.is_(None), Opportunity.deadline >= date.today()))
            .order_by(Opportunity.created_at.desc())
            .limit(20)
            .all()
        )
        for opportunity in latest:
            if opportunity.id not in seen:
                rows.append(opportunity)
            if len(rows) >= 10:
                break
    return rows


@router.post("/chat")
def chat(
    payload: ChatRequest,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    profile = ensure_profile(db, user)
    if payload.conversation_id:
        conversation = (
            db.query(Conversation)
            .filter(Conversation.id == payload.conversation_id, Conversation.user_id == user.id)
            .first()
        )
        if conversation is None:
            raise HTTPException(status_code=404, detail="Conversation not found.")
    else:
        title = payload.message.strip().split("\n")[0][:80]
        conversation = Conversation(user_id=user.id, title=title or "New conversation")
        db.add(conversation)
        db.flush()

    history = (
        db.query(Message)
        .filter(Message.conversation_id == conversation.id, Message.user_id == user.id)
        .order_by(Message.created_at.asc())
        .limit(20)
        .all()
    )
    user_message = Message(
        conversation_id=conversation.id,
        user_id=user.id,
        role="user",
        content=payload.message.strip(),
    )
    db.add(user_message)
    db.flush()

    opportunities = _context_opportunities(db, user.id)
    reply, provider, degraded = career_reply(profile, opportunities, history, payload.message.strip())
    assistant_message = Message(
        conversation_id=conversation.id,
        user_id=user.id,
        role="assistant",
        content=reply,
    )
    db.add(assistant_message)
    conversation.updated_at = utcnow()
    db.commit()
    db.refresh(assistant_message)

    sources = [
        {
            "title": opportunity.title,
            "organization": opportunity.organization,
            "url": opportunity.source_url,
            "verification_status": opportunity.verification_status,
            "is_demo": opportunity.is_demo,
        }
        for opportunity in opportunities[:4]
    ]
    return {
        "conversation_id": conversation.id,
        "message": reply,
        "provider": provider,
        "degraded": degraded,
        "sources": sources,
        "disclaimer": DISCLAIMER,
        "message_id": assistant_message.id,
    }


@router.get("/conversations")
def conversations(
    limit: int = Query(default=20, ge=1, le=50),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    rows = (
        db.query(Conversation)
        .filter(Conversation.user_id == user.id)
        .order_by(Conversation.updated_at.desc())
        .limit(limit)
        .all()
    )
    return {
        "items": [
            {
                "id": row.id,
                "title": row.title,
                "created_at": row.created_at,
                "updated_at": row.updated_at,
            }
            for row in rows
        ]
    }


@router.get("/conversations/{conversation_id}/messages")
def messages(
    conversation_id: str,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    conversation = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == user.id)
        .first()
    )
    if conversation is None:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    rows = (
        db.query(Message)
        .filter(Message.conversation_id == conversation.id, Message.user_id == user.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    return {
        "conversation": {
            "id": conversation.id,
            "title": conversation.title,
            "created_at": conversation.created_at,
            "updated_at": conversation.updated_at,
        },
        "items": [
            {
                "id": row.id,
                "conversation_id": row.conversation_id,
                "role": row.role,
                "content": row.content,
                "created_at": row.created_at,
            }
            for row in rows
        ],
    }


@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: str,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    conversation = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == user.id)
        .first()
    )
    if conversation is None:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    db.query(Message).filter(Message.conversation_id == conversation.id).delete()
    db.delete(conversation)
    db.commit()
    return {"deleted": True}
