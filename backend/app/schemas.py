"""Pydantic request/response models with validation."""

from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

WorkMode = Literal["remote", "hybrid", "onsite"]
Category = Literal["it_jobs", "internships", "government", "banking"]
EligibilityStatus = Literal["eligible", "possibly_eligible", "not_eligible", "insufficient_information"]
ApplicationStatus = Literal[
    "interested", "saved", "preparing", "applied", "assessment",
    "interview", "selected", "rejected", "withdrawn",
]


def _clean_list(values: list[str] | None) -> list[str] | None:
    if values is None:
        return None
    seen: set[str] = set()
    cleaned: list[str] = []
    for value in values:
        item = value.strip()
        key = item.lower()
        if item and key not in seen:
            seen.add(key)
            cleaned.append(item)
    return cleaned


class ProjectIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=3000)
    tech_stack: list[str] = Field(default_factory=list)
    link: str | None = Field(default=None, max_length=500)
    start_date: str | None = Field(default=None, max_length=20)
    end_date: str | None = Field(default=None, max_length=20)

    @field_validator("tech_stack")
    @classmethod
    def clean_stack(cls, value: list[str]) -> list[str]:
        return _clean_list(value) or []


class ProjectOut(ProjectIn):
    model_config = ConfigDict(from_attributes=True)
    id: str


class ExperienceIn(BaseModel):
    company: str = Field(min_length=1, max_length=200)
    role: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=3000)
    start_date: str | None = Field(default=None, max_length=20)
    end_date: str | None = Field(default=None, max_length=20)
    is_internship: bool = False


class ExperienceOut(ExperienceIn):
    model_config = ConfigDict(from_attributes=True)
    id: str


class CertificationIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    issuer: str | None = Field(default=None, max_length=200)
    issue_date: str | None = Field(default=None, max_length=20)
    credential_url: str | None = Field(default=None, max_length=500)


class CertificationOut(CertificationIn):
    model_config = ConfigDict(from_attributes=True)
    id: str


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, max_length=200)
    phone: str | None = Field(default=None, max_length=30)
    education_qualification: str | None = Field(default=None, max_length=100)
    degree: str | None = Field(default=None, max_length=150)
    specialization: str | None = Field(default=None, max_length=150)
    college_name: str | None = Field(default=None, max_length=200)
    graduation_year: int | None = Field(default=None, ge=1950, le=2040)
    cgpa: float | None = Field(default=None, ge=0, le=10)
    backlog_status: str | None = Field(default=None, max_length=100)
    skills: list[str] | None = None
    programming_languages: list[str] | None = None
    tools: list[str] | None = None
    internship_experience: str | None = Field(default=None, max_length=4000)
    preferred_roles: list[str] | None = None
    preferred_industries: list[str] | None = None
    preferred_locations: list[str] | None = None
    work_mode: WorkMode | None = None
    expected_salary: str | None = Field(default=None, max_length=100)
    government_jobs: bool | None = None
    banking_jobs: bool | None = None
    category: str | None = Field(default=None, max_length=50)
    reservation: str | None = Field(default=None, max_length=100)
    onboarding_completed: bool | None = None
    projects: list[ProjectIn] | None = None
    experiences: list[ExperienceIn] | None = None
    certifications: list[CertificationIn] | None = None

    @field_validator(
        "skills", "programming_languages", "tools", "preferred_roles",
        "preferred_industries", "preferred_locations",
    )
    @classmethod
    def clean_lists(cls, value: list[str] | None) -> list[str] | None:
        return _clean_list(value)


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    email: str | None
    full_name: str | None
    phone: str | None
    education_qualification: str | None
    degree: str | None
    specialization: str | None
    college_name: str | None
    graduation_year: int | None
    cgpa: float | None
    backlog_status: str | None
    skills: list[str] = Field(default_factory=list)
    programming_languages: list[str] = Field(default_factory=list)
    tools: list[str] = Field(default_factory=list)
    internship_experience: str | None
    preferred_roles: list[str] = Field(default_factory=list)
    preferred_industries: list[str] = Field(default_factory=list)
    preferred_locations: list[str] = Field(default_factory=list)
    work_mode: str | None
    expected_salary: str | None
    government_jobs: bool
    banking_jobs: bool
    category: str | None
    reservation: str | None
    onboarding_completed: bool
    profile_completion: int
    projects: list[ProjectOut] = Field(default_factory=list)
    experiences: list[ExperienceOut] = Field(default_factory=list)
    certifications: list[CertificationOut] = Field(default_factory=list)


class MatchOut(BaseModel):
    opportunity_id: str
    eligibility: EligibilityStatus
    relevance_score: int
    score_breakdown: dict[str, float] = Field(default_factory=dict)
    matching_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    explanation: str
    next_steps: list[str] = Field(default_factory=list)
    computed_at: datetime | None = None


class OpportunitySourceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    organization: str
    base_url: str
    source_type: str
    is_authorized: bool
    last_synced_at: datetime | None


class OpportunityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    title: str
    organization: str
    category: Category
    role_family: str | None
    description: str
    location: str | None
    state: str | None
    work_mode: str | None
    employment_type: str | None
    qualification: str | None
    degree_specializations: list[str] = Field(default_factory=list)
    min_graduation_year: int | None
    max_graduation_year: int | None
    min_cgpa: float | None
    experience_min_years: float | None
    required_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)
    salary_min: float | None
    salary_max: float | None
    salary_text: str | None
    application_url: str | None
    source_url: str | None
    published_at: datetime | None
    deadline: date | None
    last_verified_at: datetime | None
    verification_status: str
    is_demo: bool
    government_level: str | None
    exam_name: str | None
    is_saved: bool = False
    match: MatchOut | None = None


class PaginatedOpportunities(BaseModel):
    items: list[OpportunityOut]
    total: int
    page: int
    page_size: int
    pages: int
    demo_data_present: bool = False


class SavedJobOut(BaseModel):
    id: str
    opportunity: OpportunityOut
    created_at: datetime


class ApplicationCreate(BaseModel):
    opportunity_id: str | None = None
    company: str = Field(min_length=1, max_length=250)
    role: str = Field(min_length=1, max_length=250)
    application_url: str | None = Field(default=None, max_length=600)
    applied_on: date | None = None
    deadline: date | None = None
    status: ApplicationStatus = "interested"
    notes: str | None = Field(default=None, max_length=5000)
    interview_date: datetime | None = None
    follow_up_date: date | None = None


class ApplicationUpdate(BaseModel):
    company: str | None = Field(default=None, min_length=1, max_length=250)
    role: str | None = Field(default=None, min_length=1, max_length=250)
    application_url: str | None = Field(default=None, max_length=600)
    applied_on: date | None = None
    deadline: date | None = None
    status: ApplicationStatus | None = None
    notes: str | None = Field(default=None, max_length=5000)
    interview_date: datetime | None = None
    follow_up_date: date | None = None


class ApplicationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    opportunity_id: str | None
    company: str
    role: str
    application_url: str | None
    applied_on: date | None
    deadline: date | None
    status: str
    notes: str | None
    interview_date: datetime | None
    follow_up_date: date | None
    created_at: datetime
    updated_at: datetime


class ApplicationListResponse(BaseModel):
    items: list[ApplicationOut]
    total: int
    statuses: dict[str, str]


class MatchAnalyzeRequest(BaseModel):
    opportunity_ids: list[str] | None = Field(default=None, max_length=300)


class MatchResultsResponse(BaseModel):
    items: list[dict]
    summary: dict
    demo_data_present: bool = False


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversation_id: str | None = None


class ChatResponse(BaseModel):
    conversation_id: str
    message: str
    provider: str
    degraded: bool = False
    sources: list[dict] = Field(default_factory=list)
    disclaimer: str | None = None


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    conversation_id: str
    role: str
    content: str
    created_at: datetime


class ConversationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    title: str
    created_at: datetime
    updated_at: datetime


class ResumeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    filename: str
    file_type: str
    file_size: int
    created_at: datetime


class ResumeAnalyzeRequest(BaseModel):
    resume_id: str
    opportunity_id: str | None = None


class ResumeAnalysisOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    resume_id: str
    opportunity_id: str | None
    score: int
    strengths: list[str] = Field(default_factory=list)
    issues: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    ats_tips: list[str] = Field(default_factory=list)
    summary_suggestion: str | None
    score_breakdown: dict[str, float] = Field(default_factory=dict)
    provider: str
    created_at: datetime


class SkillOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    category: str
    description: str | None


class UserSkillOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    skill_id: str
    proficiency: int
    target_proficiency: int
    skill: SkillOut


class UserSkillCreate(BaseModel):
    skill_id: str | None = None
    name: str | None = Field(default=None, max_length=100)
    proficiency: int = Field(default=2, ge=1, le=5)
    target_proficiency: int = Field(default=4, ge=1, le=5)


class RoadmapRequest(BaseModel):
    target_role: str | None = Field(default=None, max_length=150)
    daily_minutes: Literal[30, 60, 90] = 60


class ProgressRequest(BaseModel):
    item_id: str = Field(min_length=1, max_length=100)
    completed: bool = True


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    type: str
    title: str
    body: str | None
    link: str | None
    read_at: datetime | None
    created_at: datetime


class NotificationListResponse(BaseModel):
    items: list[NotificationOut]
    unread_count: int
    total: int


class PreferenceUpdate(BaseModel):
    weights: dict[str, float] | None = None
    email_notifications: bool | None = None
    reminder_days: int | None = Field(default=None, ge=1, le=30)


class DemoSessionRequest(BaseModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=200)
