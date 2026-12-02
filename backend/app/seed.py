"""Development seed data.

Every opportunity seeded here is explicitly marked DEMO and unverified.
Official URLs point to the organisations' real careers/notification pages; the
titles, dates and requirements are illustrative samples, never live vacancies.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from sqlalchemy.orm import Session

from .catalog import SKILL_CATALOG
from .models import EligibilityRule, Opportunity, OpportunitySource, Skill

DEMO_TEXT = (
    "DEMO SAMPLE — This record illustrates the product's data model. It is not a live vacancy "
    "and has not been verified. Open the official source and confirm every detail before applying."
)

SOURCES = [
    ("tcs", "TCS Careers", "Tata Consultancy Services", "https://www.tcs.com/careers"),
    ("infosys", "Infosys Careers", "Infosys", "https://www.infosys.com/careers/"),
    ("wipro", "Wipro Careers", "Wipro", "https://careers.wipro.com/"),
    ("accenture", "Accenture Careers India", "Accenture", "https://www.accenture.com/in-en/careers"),
    ("ibm", "IBM Careers", "IBM", "https://www.ibm.com/careers"),
    ("capgemini", "Capgemini Careers India", "Capgemini", "https://www.capgemini.com/in-en/careers/"),
    ("cognizant", "Cognizant Careers", "Cognizant", "https://careers.cognizant.com/global/en"),
    ("deloitte", "Deloitte India Careers", "Deloitte", "https://www2.deloitte.com/in/en/careers.html"),
    ("ltimindtree", "LTIMindtree Careers", "LTIMindtree", "https://www.ltimindtree.com/careers/"),
    ("zoho", "Zoho Careers", "Zoho", "https://www.zoho.com/careers/"),
    ("fractal", "Fractal Careers", "Fractal Analytics", "https://fractal.ai/careers/"),
    ("microsoft", "Microsoft Careers", "Microsoft", "https://careers.microsoft.com/"),
    ("freshworks", "Freshworks Careers", "Freshworks", "https://careers.freshworks.com/"),
    ("ssc", "Staff Selection Commission", "SSC", "https://ssc.gov.in/"),
    ("upsc", "Union Public Service Commission", "UPSC", "https://upsc.gov.in/"),
    ("rrb", "Indian Railways Recruitment", "Indian Railways", "https://indianrailways.gov.in/"),
    ("appsc", "Andhra Pradesh Public Service Commission", "APPSC", "https://psc.ap.gov.in/"),
    ("sbi", "SBI Careers", "State Bank of India", "https://sbi.co.in/web/careers"),
    ("ibps", "Institute of Banking Personnel Selection", "IBPS", "https://www.ibps.in/"),
    ("rbi", "Reserve Bank of India Careers", "RBI", "https://www.rbi.org.in/Scripts/Careers.aspx"),
]

NOW = datetime.now(timezone.utc)
TODAY = date.today()


def _opp(
    key: str,
    *,
    title: str,
    organization: str,
    category: str,
    role_family: str,
    description: str,
    location: str,
    state: str,
    work_mode: str,
    employment_type: str,
    qualification: str,
    required_skills: list[str],
    preferred_skills: list[str] | None = None,
    deadline_days: int,
    min_cgpa: float | None = None,
    min_graduation_year: int | None = None,
    max_graduation_year: int | None = None,
    experience_min_years: float = 0,
    degree_specializations: list[str] | None = None,
    government_level: str | None = None,
    exam_name: str | None = None,
    salary_text: str | None = None,
    published_days_ago: int = 5,
    source_key: str | None = None,
) -> dict:
    source_key = source_key or key
    return {
        "source_key": source_key,
        "title": title,
        "organization": organization,
        "category": category,
        "role_family": role_family,
        "description": f"{DEMO_TEXT}\n\n{description}",
        "location": location,
        "state": state,
        "work_mode": work_mode,
        "employment_type": employment_type,
        "qualification": qualification,
        "degree_specializations": degree_specializations or [],
        "min_graduation_year": min_graduation_year,
        "max_graduation_year": max_graduation_year,
        "min_cgpa": min_cgpa,
        "experience_min_years": experience_min_years,
        "required_skills": required_skills,
        "preferred_skills": preferred_skills or [],
        "salary_text": salary_text or "Not disclosed in this demo record — verify the official posting.",
        "deadline": TODAY + timedelta(days=deadline_days),
        "published_at": NOW - timedelta(days=published_days_ago),
        "exam_name": exam_name,
        "government_level": government_level,
    }


DEMO_OPPORTUNITIES: list[dict] = [
    _opp(
        "tcs", title="Junior Data Analyst", organization="Tata Consultancy Services",
        category="it_jobs", role_family="data", location="Hyderabad", state="Telangana",
        work_mode="hybrid", employment_type="full-time", qualification="Bachelor's degree",
        required_skills=["SQL", "Python", "Excel", "Power BI"],
        preferred_skills=["Statistics", "Communication", "Data Analytics"],
        deadline_days=25, min_cgpa=6.0, min_graduation_year=2023, max_graduation_year=2027,
        description=(
            "Sample entry-level analytics role: clean datasets, write SQL queries, build Power BI "
            "dashboards and present insights to business stakeholders."
        ),
    ),
    _opp(
        "infosys", title="Python Developer", organization="Infosys",
        category="it_jobs", role_family="software", location="Bengaluru", state="Karnataka",
        work_mode="hybrid", employment_type="full-time", qualification="Bachelor's degree",
        required_skills=["Python", "SQL", "Git & GitHub"],
        preferred_skills=["FastAPI", "Problem Solving", "Communication"],
        deadline_days=18, min_graduation_year=2024, max_graduation_year=2027,
        description="Sample role: develop and test Python services, collaborate in Git-based code reviews and document APIs.",
    ),
    _opp(
        "wipro", title="Graduate Engineer Trainee", organization="Wipro",
        category="it_jobs", role_family="software", location="Pune", state="Maharashtra",
        work_mode="onsite", employment_type="full-time", qualification="B.E / B.Tech",
        required_skills=["Problem Solving", "Communication", "Data Structures & Algorithms"],
        preferred_skills=["Java", "SQL", "Git & GitHub"],
        deadline_days=30, min_cgpa=6.5, min_graduation_year=2026, max_graduation_year=2026,
        description="Sample graduate trainee programme with structured training and project rotations.",
    ),
    _opp(
        "accenture", title="Frontend Developer (Entry Level)", organization="Accenture",
        category="it_jobs", role_family="software", location="Hyderabad", state="Telangana",
        work_mode="hybrid", employment_type="full-time", qualification="Bachelor's degree",
        required_skills=["JavaScript", "React", "HTML & CSS", "TypeScript"],
        preferred_skills=["Git & GitHub", "Communication"],
        deadline_days=20, min_graduation_year=2024, max_graduation_year=2027,
        description="Sample role: build accessible React interfaces, integrate REST APIs and contribute to design-system components.",
    ),
    _opp(
        "ibm", title="Backend Developer", organization="IBM",
        category="it_jobs", role_family="software", location="Bengaluru", state="Karnataka",
        work_mode="hybrid", employment_type="full-time", qualification="Bachelor's degree",
        required_skills=["Python", "FastAPI", "SQL"],
        preferred_skills=["Docker", "Git & GitHub", "System Design"],
        deadline_days=22, min_graduation_year=2023, max_graduation_year=2027,
        description="Sample backend role: implement typed REST APIs, database models and automated tests.",
    ),
    _opp(
        "capgemini", title="QA Tester", organization="Capgemini",
        category="it_jobs", role_family="software", location="Chennai", state="Tamil Nadu",
        work_mode="onsite", employment_type="full-time", qualification="Bachelor's degree",
        required_skills=["Testing & QA", "SQL"],
        preferred_skills=["Problem Solving", "Communication", "Git & GitHub"],
        deadline_days=28, min_graduation_year=2023, max_graduation_year=2027,
        description="Sample role: write test cases, perform API and regression testing and report defects clearly.",
    ),
    _opp(
        "cognizant", title="Data Engineer (Entry Level)", organization="Cognizant",
        category="it_jobs", role_family="data", location="Hyderabad", state="Telangana",
        work_mode="hybrid", employment_type="full-time", qualification="Bachelor's degree",
        required_skills=["Python", "SQL", "Data Engineering"],
        preferred_skills=["Cloud Fundamentals", "Linux", "Git & GitHub"],
        deadline_days=35, min_graduation_year=2023, max_graduation_year=2026,
        description="Sample role: build batch data pipelines, transform data with SQL/Python and monitor data quality.",
    ),
    _opp(
        "deloitte", title="Business Analyst", organization="Deloitte",
        category="it_jobs", role_family="business", location="Gurugram", state="Haryana",
        work_mode="hybrid", employment_type="full-time", qualification="Bachelor's degree",
        required_skills=["Excel", "SQL", "Business Analysis", "Communication"],
        preferred_skills=["Power BI", "Data Analytics"],
        deadline_days=24, min_graduation_year=2023, max_graduation_year=2027,
        description="Sample role: gather requirements, map processes, analyse data and present recommendations.",
    ),
    _opp(
        "ltimindtree", title="Power BI Developer", organization="LTIMindtree",
        category="it_jobs", role_family="data", location="Mumbai", state="Maharashtra",
        work_mode="hybrid", employment_type="full-time", qualification="Bachelor's degree",
        required_skills=["Power BI", "SQL", "Excel"],
        preferred_skills=["Data Analytics", "Statistics", "Communication"],
        deadline_days=27, min_graduation_year=2023, max_graduation_year=2027,
        description="Sample role: model data, write DAX measures and publish maintainable Power BI reports.",
    ),
    _opp(
        "ibm", title="Data Science Intern", organization="IBM",
        category="internships", role_family="data", location="Remote (India)", state=None,  # type: ignore[arg-type]
        work_mode="remote", employment_type="internship", qualification="Bachelor's degree (pursuing)",
        required_skills=["Python", "Pandas", "Machine Learning"],
        preferred_skills=["Statistics", "NumPy", "SQL"],
        deadline_days=14, min_graduation_year=2025, max_graduation_year=2028,
        description="Sample paid internship: explore datasets, build baseline models and present findings with a mentor.",
    ),
    _opp(
        "deloitte", title="Data Analytics Intern", organization="Deloitte",
        category="internships", role_family="data", location="Hyderabad", state="Telangana",
        work_mode="hybrid", employment_type="internship", qualification="Bachelor's degree (pursuing)",
        required_skills=["Excel", "SQL", "Data Analytics"],
        preferred_skills=["Power BI", "Statistics", "Communication"],
        deadline_days=12, min_graduation_year=2025, max_graduation_year=2028,
        description="Sample internship: support client analytics work, clean data and prepare dashboard-ready datasets.",
    ),
    _opp(
        "zoho", title="Python Developer Intern", organization="Zoho",
        category="internships", role_family="software", location="Chennai", state="Tamil Nadu",
        work_mode="onsite", employment_type="internship", qualification="Bachelor's degree (pursuing)",
        required_skills=["Python", "Git & GitHub"],
        preferred_skills=["SQL", "Problem Solving"],
        deadline_days=16, min_graduation_year=2025, max_graduation_year=2028,
        description="Sample internship: build small internal tools and learn production Python practices.",
    ),
    _opp(
        "fractal", title="AI/ML Intern", organization="Fractal Analytics",
        category="internships", role_family="data", location="Remote (India)", state=None,  # type: ignore[arg-type]
        work_mode="remote", employment_type="internship", qualification="Bachelor's degree (pursuing)",
        required_skills=["Python", "Machine Learning", "Statistics"],
        preferred_skills=["Pandas", "NumPy", "Communication"],
        deadline_days=21, min_graduation_year=2025, max_graduation_year=2028,
        description="Sample research-flavoured internship: prototype ML models and document evaluation results.",
    ),
    _opp(
        "microsoft", title="Software Development Intern", organization="Microsoft",
        category="internships", role_family="software", location="Hyderabad", state="Telangana",
        work_mode="onsite", employment_type="internship", qualification="Bachelor's degree (pursuing)",
        required_skills=["Data Structures & Algorithms", "Problem Solving"],
        preferred_skills=["Python", "Git & GitHub", "System Design"],
        deadline_days=40, min_graduation_year=2026, max_graduation_year=2028,
        description="Sample internship: contribute to a real engineering project with code reviews and mentorship.",
    ),
    _opp(
        "freshworks", title="Web Development Intern", organization="Freshworks",
        category="internships", role_family="software", location="Chennai", state="Tamil Nadu",
        work_mode="hybrid", employment_type="internship", qualification="Bachelor's degree (pursuing)",
        required_skills=["HTML & CSS", "JavaScript", "React"],
        preferred_skills=["TypeScript", "Git & GitHub", "Communication"],
        deadline_days=19, min_graduation_year=2025, max_graduation_year=2028,
        description="Sample internship: ship frontend components and learn accessibility and testing basics.",
    ),
    _opp(
        "ssc", title="SSC CGL 2026 (Combined Graduate Level)", organization="SSC",
        category="government", role_family="government", location="All India", state=None,  # type: ignore[arg-type]
        work_mode="onsite", employment_type="full-time", qualification="Bachelor's Degree",
        required_skills=[], preferred_skills=[], deadline_days=45,
        government_level="central", exam_name="SSC CGL",
        description=(
            "DEMO government notification entry. Actual vacancies, age limits, posts and dates are published "
            "only in the official SSC notice. Check ssc.gov.in and the current notice PDF."
        ),
    ),
    _opp(
        "ssc", title="SSC CHSL 2026 (12th Level)", organization="SSC",
        category="government", role_family="government", location="All India", state=None,  # type: ignore[arg-type]
        work_mode="onsite", employment_type="full-time", qualification="12th pass",
        required_skills=[], preferred_skills=[], deadline_days=38,
        government_level="central", exam_name="SSC CHSL",
        description="DEMO 12th-level government notification sample. Verify the official SSC notice, age limits and post details.",
    ),
    _opp(
        "upsc", title="UPSC Civil Services Examination 2026", organization="UPSC",
        category="government", role_family="government", location="All India", state=None,  # type: ignore[arg-type]
        work_mode="onsite", employment_type="full-time", qualification="Bachelor's Degree",
        required_skills=[], preferred_skills=[], deadline_days=60,
        government_level="central", exam_name="CSE",
        description="DEMO UPSC notification sample. Eligibility, age relaxation, attempts and dates must be checked in the official notification.",
    ),
    _opp(
        "rrb", title="RRB NTPC 2026", organization="Indian Railways",
        category="government", role_family="government", location="All India", state=None,  # type: ignore[arg-type]
        work_mode="onsite", employment_type="full-time", qualification="12th pass or Bachelor's Degree",
        required_skills=[], preferred_skills=[], deadline_days=50,
        government_level="central", exam_name="NTPC",
        description="DEMO railway recruitment sample. Check the official RRB notification for post-wise qualification and age limits.",
    ),
    _opp(
        "appsc", title="APPSC Group II Services", organization="APPSC",
        category="government", role_family="government", location="Andhra Pradesh", state="Andhra Pradesh",
        work_mode="onsite", employment_type="full-time", qualification="Bachelor's Degree",
        required_skills=[], preferred_skills=[], deadline_days=42,
        government_level="state", exam_name="Group II",
        description="DEMO Andhra Pradesh government notification sample. Verify the official APPSC notification and local eligibility rules.",
    ),
    _opp(
        "rrb", title="Indian Railways Act Apprentice", organization="Indian Railways",
        category="government", role_family="government", location="Multiple locations", state=None,  # type: ignore[arg-type]
        work_mode="onsite", employment_type="apprenticeship", qualification="10th pass / ITI",
        required_skills=[], preferred_skills=[], deadline_days=33,
        government_level="central", exam_name="Act Apprentice",
        description="DEMO apprenticeship sample. Verify trade, stipend and eligibility in the official railway notification.",
    ),
    _opp(
        "sbi", title="SBI Probationary Officer 2026", organization="State Bank of India",
        category="banking", role_family="banking", location="All India", state=None,  # type: ignore[arg-type]
        work_mode="onsite", employment_type="full-time", qualification="Bachelor's Degree",
        required_skills=[], preferred_skills=[], deadline_days=31,
        government_level="public_sector_bank", exam_name="PO",
        description="DEMO banking notification sample. Verify vacancies, age, attempts, reservation and dates on the official SBI careers page.",
    ),
    _opp(
        "ibps", title="IBPS PO 2026", organization="IBPS",
        category="banking", role_family="banking", location="All India", state=None,  # type: ignore[arg-type]
        work_mode="onsite", employment_type="full-time", qualification="Bachelor's Degree",
        required_skills=[], preferred_skills=[], deadline_days=52,
        government_level="public_sector_bank", exam_name="PO",
        description="DEMO IBPS notification sample. The official IBPS advertisement controls eligibility and participating banks.",
    ),
    _opp(
        "ibps", title="IBPS Clerk 2026", organization="IBPS",
        category="banking", role_family="banking", location="All India", state=None,  # type: ignore[arg-type]
        work_mode="onsite", employment_type="full-time", qualification="Bachelor's Degree",
        required_skills=[], preferred_skills=[], deadline_days=48,
        government_level="public_sector_bank", exam_name="Clerk",
        description="DEMO IBPS clerk notification sample. Confirm language, age and graduation requirements in the official notice.",
    ),
    _opp(
        "ibps", title="IBPS RRB Office Assistant 2026", organization="IBPS",
        category="banking", role_family="banking", location="All India", state=None,  # type: ignore[arg-type]
        work_mode="onsite", employment_type="full-time", qualification="Bachelor's Degree",
        required_skills=[], preferred_skills=[], deadline_days=55,
        government_level="regional_rural_bank", exam_name="RRB Office Assistant",
        description="DEMO RRB notification sample. Regional language and local eligibility rules must be checked officially.",
    ),
    _opp(
        "rbi", title="RBI Grade B Officer 2026", organization="RBI",
        category="banking", role_family="banking", location="All India", state=None,  # type: ignore[arg-type]
        work_mode="onsite", employment_type="full-time", qualification="Bachelor's Degree",
        required_skills=[], preferred_skills=[], deadline_days=44,
        government_level="central_bank", exam_name="Grade B",
        description="DEMO RBI notification sample. Verify the official RBI advertisement for stream, age and attempt details.",
    ),
    _opp(
        "sbi", title="SBI Apprentice 2026", organization="State Bank of India",
        category="banking", role_family="banking", location="Multiple states", state=None,  # type: ignore[arg-type]
        work_mode="onsite", employment_type="apprenticeship", qualification="Bachelor's Degree",
        required_skills=[], preferred_skills=[], deadline_days=26,
        government_level="public_sector_bank", exam_name="Apprentice",
        description="DEMO apprenticeship sample. Check the official SBI advertisement for state-wise seats and eligibility.",
    ),
]


def seed_skills(db: Session) -> int:
    existing = {skill.name for skill in db.query(Skill).all()}
    created = 0
    for item in SKILL_CATALOG:
        if item["name"] not in existing:
            db.add(Skill(**item))
            created += 1
    if created:
        db.commit()
    return created


def seed_opportunities(db: Session) -> int:
    if db.query(Opportunity).count() > 0:
        return 0

    source_map: dict[str, OpportunitySource] = {}
    for key, name, organization, url in SOURCES:
        source = OpportunitySource(
            name=name,
            organization=organization,
            base_url=url,
            source_type="official_website",
            is_authorized=True,
        )
        db.add(source)
        source_map[key] = source
    db.flush()

    created = 0
    for data in DEMO_OPPORTUNITIES:
        row = dict(data)
        source = source_map[row.pop("source_key")]
        opportunity = Opportunity(
            **row,
            source_id=source.id,
            application_url=source.base_url,
            source_url=source.base_url,
            last_verified_at=NOW,
            verification_status="unverified",
            is_demo=True,
        )
        db.add(opportunity)
        db.flush()
        if opportunity.category in {"government", "banking"}:
            db.add(
                EligibilityRule(
                    opportunity_id=opportunity.id,
                    rule_type="manual_verification",
                    field="official_notification",
                    operator="manual",
                    value="Read the current official notification",
                    description=(
                        "Age limits, age relaxation, attempt limits, local language requirements and "
                        "post-wise rules vary. CareerPilot does not infer these without a complete notification."
                    ),
                    is_mandatory=True,
                )
            )
        created += 1
    db.commit()
    return created


def seed_database(db: Session) -> dict[str, int]:
    skills = seed_skills(db)
    opportunities = seed_opportunities(db)
    return {"skills": skills, "opportunities": opportunities}
