"""Secure resume upload, extraction and analysis endpoints."""

from __future__ import annotations

import re

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..deps import ensure_profile, get_current_user
from ..models import Opportunity, Resume, ResumeAnalysis
from ..schemas import ResumeAnalyzeRequest
from ..services.gemini import DISCLAIMER
from ..services.notifications import notify
from ..services.resume import extract_resume
from ..services.storage import StorageError, delete_resume_file, store_resume_file

router = APIRouter(prefix="/resume", tags=["resume"])


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_resume(
    file: UploadFile = File(...),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    filename = (file.filename or "resume").strip()
    extension = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if extension not in {"pdf", "docx"}:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Only PDF and DOCX files are accepted.",
        )
    limit = settings.max_upload_mb * 1024 * 1024
    contents = await file.read(limit + 1)
    if len(contents) > limit:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds the {settings.max_upload_mb} MB limit.",
        )
    try:
        extracted = extract_resume(filename, contents)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    resume = Resume(
        user_id=user.id,
        filename=re.sub(r"[^A-Za-z0-9._-]", "_", filename)[:255],
        file_type=extracted.file_type,
        file_size=len(contents),
        extracted_text=extracted.text,
    )
    db.add(resume)
    db.flush()

    try:
        storage_path = await run_in_threadpool(
            store_resume_file,
            user.id,
            contents,
            extracted.file_type,
        )
    except StorageError as exc:
        db.rollback()
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    resume.storage_path = storage_path
    try:
        db.commit()
        db.refresh(resume)
    except Exception:
        db.rollback()
        try:
            await run_in_threadpool(delete_resume_file, storage_path)
        except StorageError:
            pass
        raise

    storage_label = "Supabase Storage" if settings.supabase_storage_configured else "the backend server"
    return {
        "resume": {
            "id": resume.id,
            "filename": resume.filename,
            "file_type": resume.file_type,
            "file_size": resume.file_size,
            "created_at": resume.created_at,
        },
        "extracted_characters": len(extracted.text),
        "privacy_note": (
            f"The file is stored privately in {storage_label}. "
            + (
                "When you run AI analysis, extracted text is sent to Google Gemini."
                if settings.gemini_configured
                else "Gemini is not configured, so analysis stays on this server."
            )
        ),
    }


@router.post("/analyze")
def analyze(
    payload: ResumeAnalyzeRequest,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    profile = ensure_profile(db, user)
    resume = (
        db.query(Resume)
        .filter(Resume.id == payload.resume_id, Resume.user_id == user.id)
        .first()
    )
    if resume is None:
        raise HTTPException(status_code=404, detail="Resume not found.")
    opportunity = None
    if payload.opportunity_id:
        opportunity = db.get(Opportunity, payload.opportunity_id)
        if opportunity is None:
            raise HTTPException(status_code=404, detail="Target opportunity not found.")
    from ..services.resume import analyze_resume

    result = analyze_resume(profile, resume.extracted_text, opportunity)
    analysis = ResumeAnalysis(
        user_id=user.id,
        resume_id=resume.id,
        opportunity_id=opportunity.id if opportunity else None,
        score=result["score"],
        strengths=result["strengths"],
        issues=result["issues"],
        recommendations=result["recommendations"],
        missing_skills=result["missing_skills"],
        ats_tips=result["ats_tips"],
        summary_suggestion=result["summary_suggestion"],
        score_breakdown=result["score_breakdown"],
        provider=result["provider"],
    )
    db.add(analysis)
    notify(
        db,
        user.id,
        "resume",
        f"Resume score: {result['score']}/100",
        "Open Resume Intelligence to review recommendations. Verify every claim before exporting.",
        "/resume",
        commit=False,
    )
    db.commit()
    db.refresh(analysis)
    return {
        "analysis": {
            "id": analysis.id,
            "resume_id": analysis.resume_id,
            "opportunity_id": analysis.opportunity_id,
            "score": analysis.score,
            "strengths": analysis.strengths,
            "issues": analysis.issues,
            "recommendations": analysis.recommendations,
            "missing_skills": analysis.missing_skills,
            "ats_tips": analysis.ats_tips,
            "summary_suggestion": analysis.summary_suggestion,
            "score_breakdown": analysis.score_breakdown,
            "provider": analysis.provider,
            "created_at": analysis.created_at,
        },
        "meta": result["meta"],
        "disclaimer": DISCLAIMER,
        "privacy_note": "AI suggestions must be reviewed by you. Never export claims you cannot verify.",
    }


@router.get("/history")
def history(user=Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    resumes = (
        db.query(Resume)
        .filter(Resume.user_id == user.id)
        .order_by(Resume.created_at.desc())
        .limit(25)
        .all()
    )
    items = []
    for resume in resumes:
        latest = (
            db.query(ResumeAnalysis)
            .filter(ResumeAnalysis.resume_id == resume.id, ResumeAnalysis.user_id == user.id)
            .order_by(ResumeAnalysis.created_at.desc())
            .first()
        )
        items.append(
            {
                "resume": {
                    "id": resume.id,
                    "filename": resume.filename,
                    "file_type": resume.file_type,
                    "file_size": resume.file_size,
                    "created_at": resume.created_at,
                },
                "latest_analysis": {
                    "id": latest.id,
                    "score": latest.score,
                    "provider": latest.provider,
                    "created_at": latest.created_at,
                    "strengths": latest.strengths,
                    "issues": latest.issues,
                    "recommendations": latest.recommendations,
                    "missing_skills": latest.missing_skills,
                    "ats_tips": latest.ats_tips,
                    "summary_suggestion": latest.summary_suggestion,
                    "score_breakdown": latest.score_breakdown,
                }
                if latest
                else None,
            }
        )
    return {"items": items}


@router.delete("/{resume_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def delete_resume(
    resume_id: str,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == user.id).first()
    if resume is None:
        raise HTTPException(status_code=404, detail="Resume not found.")
    db.query(ResumeAnalysis).filter(
        ResumeAnalysis.resume_id == resume.id, ResumeAnalysis.user_id == user.id
    ).delete()
    try:
        delete_resume_file(resume.storage_path)
    except StorageError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    db.delete(resume)
    db.commit()
