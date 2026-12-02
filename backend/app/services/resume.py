"""Secure resume extraction and rule-based ATS analysis."""

from __future__ import annotations

import io
import re
from dataclasses import dataclass
from typing import Any

from ..catalog import RESUME_SKILL_KEYWORDS, ROLE_SKILLS
from ..config import settings
from ..models import Opportunity, Profile
from .gemini import refine_resume_with_ai

ALLOWED_EXTENSIONS = {".pdf", ".docx"}
MAX_TEXT_CHARS = 200_000


@dataclass(slots=True)
class ExtractedResume:
    text: str
    file_type: str


def extract_resume(filename: str, content: bytes) -> ExtractedResume:
    extension = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if extension not in ALLOWED_EXTENSIONS:
        raise ValueError("Only PDF and DOCX resumes are supported.")
    if not content:
        raise ValueError("The uploaded file is empty.")

    if extension == ".pdf":
        if not content.startswith(b"%PDF"):
            raise ValueError("The file does not look like a valid PDF.")
        try:
            from pypdf import PdfReader

            reader = PdfReader(io.BytesIO(content))
            if len(reader.pages) > 30:
                raise ValueError("Resume has too many pages (maximum 30).")
            text = "\n".join((page.extract_text() or "") for page in reader.pages)
        except ValueError:
            raise
        except Exception as exc:
            raise ValueError("Could not read this PDF. Export it as a text-based PDF and try again.") from exc
    else:
        if not content.startswith(b"PK"):
            raise ValueError("The file does not look like a valid DOCX document.")
        try:
            import docx

            document = docx.Document(io.BytesIO(content))
            text = "\n".join(paragraph.text for paragraph in document.paragraphs)
        except Exception as exc:
            raise ValueError("Could not read this DOCX file. Re-save it in Word and try again.") from exc

    cleaned = re.sub(r"\n{3,}", "\n\n", text).strip()
    if len(cleaned) < 80:
        raise ValueError(
            "Very little text could be extracted. Scanned PDFs need OCR; upload a text-based PDF or DOCX."
        )
    return ExtractedResume(text=cleaned[:MAX_TEXT_CHARS], file_type=extension.lstrip("."))


def _section_presence(text: str) -> dict[str, bool]:
    lower = text.lower()
    patterns = {
        "summary": r"(professional\s+summary|career\s+objective|summary|objective|profile)",
        "education": r"(education|academic\s+qualifications|qualifications)",
        "skills": r"(technical\s+skills|skills|technologies|tech\s+stack)",
        "projects": r"(projects|academic\s+projects|personal\s+projects)",
        "experience": r"(experience|internship|work\s+history|employment)",
        "certifications": r"(certifications?|licenses?|courses?)",
        "achievements": r"(achievements?|awards?|accomplishments?)",
    }
    return {name: bool(re.search(pattern, lower)) for name, pattern in patterns.items()}


def _find_skills(text: str) -> list[str]:
    lower = text.lower()
    found: list[str] = []
    for keyword in RESUME_SKILL_KEYWORDS:
        if re.search(rf"(?<![a-z0-9]){re.escape(keyword)}(?![a-z0-9])", lower):
            found.append(keyword)
    return sorted(set(found))


def _target_skills(profile: Profile, opportunity: Opportunity | None) -> tuple[str, list[str]]:
    if opportunity:
        role = opportunity.title
        required = [s for s in (opportunity.required_skills or []) if s]
        if required:
            return role, required
    role = (profile.preferred_roles or ["software developer"])[0]
    mapped = ROLE_SKILLS["default"]
    for key, skills in ROLE_SKILLS.items():
        if key in role.lower() or role.lower() in key:
            mapped = skills
            break
    return role, mapped


def analyze_resume(
    profile: Profile,
    text: str,
    opportunity: Opportunity | None = None,
) -> dict[str, Any]:
    lower = text.lower()
    words = re.findall(r"\b[a-zA-Z][a-zA-Z+#.-]*\b", text)
    word_count = len(words)
    sections = _section_presence(text)
    skills = _find_skills(text)
    target_role, target_skills = _target_skills(profile, opportunity)
    target_norm = {skill.lower() for skill in target_skills}
    resume_norm = {skill.lower() for skill in skills}
    matching_skills = sorted(target_norm & resume_norm)
    missing_skills = sorted(target_norm - resume_norm)

    email_present = bool(re.search(r"[\w.+-]+@[\w-]+\.[\w.]+", text))
    phone_present = bool(re.search(r"(\+?\d[\d\s-]{8,}\d)", text))
    linkedin_present = "linkedin.com/" in lower
    links_present = bool(re.search(r"(github\.com/|gitlab\.com/|https?://)", lower))
    metrics = re.findall(r"\b\d+(?:\.\d+)?\s*(?:%|percent|x|users|records|rows|projects|months|weeks|hours|k|m)?\b", lower)
    strong_metrics = [m for m in metrics if "%" in m or re.search(r"\d+\s*(?:k|m|users|records|rows)", m)]
    action_verbs = {
        "built", "developed", "designed", "implemented", "automated", "analysed", "analyzed",
        "improved", "reduced", "increased", "created", "led", "deployed", "optimised", "optimized",
    }
    verb_hits = sorted({word for word in lower.split() if word.strip(".,;:") in action_verbs})

    score_parts = {
        "contact": (4 if email_present else 0) + (3 if phone_present else 0) + (3 if linkedin_present else 0),
        "sections": min(20, sum(3 for key in ("summary", "education", "skills", "projects", "experience") if sections[key])
                        + (5 if sections["certifications"] or sections["achievements"] else 0)),
        "skills": int(round(
            ((len(matching_skills) / max(1, len(target_skills))) * 0.75
             + min(1.0, len(skills) / 12) * 0.25) * 25
        )),
        "evidence": (
            (10 if sections["projects"] else 0)
            + (10 if sections["experience"] else 0)
            + (5 if strong_metrics or len(verb_hits) >= 4 else 2 if verb_hits else 0)
        ),
        "ats": (
            (8 if 300 <= word_count <= 900 else 4 if 180 <= word_count <= 1200 else 0)
            + (6 if sections["skills"] and sections["education"] else 3)
            + (6 if links_present or email_present else 0)
        ),
    }
    score = max(0, min(100, sum(score_parts.values())))

    strengths: list[str] = []
    if matching_skills:
        strengths.append(f"Resume already evidences target skills: {', '.join(matching_skills[:8])}.")
    if sections["projects"]:
        strengths.append("Projects section found — this is valuable for fresher applications.")
    if sections["experience"]:
        strengths.append("Experience/internship section found.")
    if strong_metrics:
        strengths.append(f"Quantified outcomes detected ({len(strong_metrics)} metric phrase(s)).")
    if verb_hits:
        strengths.append(f"Action verbs used: {', '.join(verb_hits[:6])}.")
    if email_present and phone_present:
        strengths.append("Email and phone contact details were detected.")
    if not strengths:
        strengths.append("The resume is readable and text extraction succeeded; structure needs work.")

    issues: list[str] = []
    missing_sections = [name for name in ("summary", "education", "skills", "projects", "experience") if not sections[name]]
    if missing_sections:
        issues.append(f"Missing or undetected sections: {', '.join(missing_sections)}.")
    if not email_present or not phone_present:
        issues.append("Contact block is incomplete (email and phone should be visible at the top).")
    if not linkedin_present:
        issues.append("No LinkedIn profile URL detected.")
    if word_count < 300:
        issues.append(f"Resume is short ({word_count} words); add concrete project evidence, not filler.")
    if word_count > 900:
        issues.append(f"Resume is long ({word_count} words); tighten to the most relevant evidence.")
    if not strong_metrics and not verb_hits:
        issues.append("Bullets lack measurable outcomes or strong action verbs.")
    if missing_skills:
        issues.append(f"No evidence found for target skills: {', '.join(missing_skills[:6])}.")
    if score_parts["ats"] < 12:
        issues.append("ATS structure is weak: use standard section headings and a single-column layout.")

    recommendations: list[str] = []
    if missing_sections:
        recommendations.append(
            "Add standard headings: Summary, Skills, Education, Projects, Experience, Certifications."
        )
    if missing_skills:
        recommendations.append(
            f"Only add the missing skills ({', '.join(missing_skills[:5])}) after you can evidence them with coursework or projects."
        )
    recommendations += [
        "Rewrite each bullet as: action verb + what you built + technology + measurable result.",
        "Mirror the target role's terminology in the Skills and Summary sections without inflating claims.",
        "Keep the resume to one page for freshers; most recent and relevant work first.",
        "Use a single-column, text-selectable PDF for ATS compatibility.",
        "Remove photos, skill rating bars, tables and graphics that ATS parsers may drop.",
    ]

    top_project = (profile.projects or [None])[0]
    education = " ".join(filter(None, [profile.degree, profile.specialization]))
    summary_bits = [profile.full_name or "Candidate"]
    if education:
        summary_bits.append(education)
    if matching_skills:
        summary_bits.append(f"with hands-on experience in {', '.join(matching_skills[:3])}")
    if top_project:
        summary_bits.append(f'and project work including "{top_project.title}"')
    summary_suggestion = (
        " ".join(summary_bits)
        + f". Seeking a {target_role} role where I can apply verified skills and continue learning. "
        "Only add this summary if every claim is accurate and your own."
    )

    ats_tips = [
        "Keep file name professional: Firstname_Lastname_Role.pdf.",
        "Place contact details as plain text, not in a header/footer or image.",
        "Use the exact skill names from the target notification where they accurately describe you.",
        "Avoid columns, text boxes and icons; standard headings parse more reliably.",
        "Submit the same facts you can support in an interview and background verification.",
    ]

    provider = "rules_engine"
    if settings.gemini_configured:
        refined = refine_resume_with_ai(text, profile, target_role, target_skills)
        if refined:
            provider = "gemini+rules_engine"
            if refined.get("strengths"):
                strengths = strengths + [item for item in refined["strengths"] if item not in strengths]
            if refined.get("recommendations"):
                recommendations = [item for item in refined["recommendations"] if item not in recommendations] + recommendations
            if refined.get("summary_suggestion"):
                summary_suggestion = refined["summary_suggestion"]

    return {
        "score": score,
        "strengths": strengths[:6],
        "issues": issues[:8],
        "recommendations": recommendations[:10],
        "missing_skills": missing_skills,
        "ats_tips": ats_tips,
        "summary_suggestion": summary_suggestion,
        "score_breakdown": {
            "contact_details": float(score_parts["contact"]),
            "section_coverage": float(score_parts["sections"]),
            "skills_relevance": float(score_parts["skills"]),
            "evidence_strength": float(score_parts["evidence"]),
            "ats_readability": float(score_parts["ats"]),
        },
        "provider": provider,
        "meta": {
            "word_count": word_count,
            "detected_skills": skills,
            "target_role": target_role,
            "matching_skills": matching_skills,
            "sections": sections,
        },
    }
