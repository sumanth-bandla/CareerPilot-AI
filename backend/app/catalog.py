"""Curated skill, role and free-learning-resource catalogue."""

from __future__ import annotations

from typing import Any

SKILL_CATALOG: list[dict[str, Any]] = [
    {"name": "Python", "category": "programming", "description": "General-purpose programming for automation, data and backend APIs."},
    {"name": "SQL", "category": "data", "description": "Querying, joining and aggregating relational data."},
    {"name": "Data Structures & Algorithms", "category": "computer_science", "description": "Problem solving with arrays, maps, trees and complexity analysis."},
    {"name": "Data Analytics", "category": "data", "description": "Turning raw data into validated, decision-ready insights."},
    {"name": "Statistics", "category": "data", "description": "Descriptive statistics, probability and hypothesis testing."},
    {"name": "Excel", "category": "tools", "description": "Spreadsheet analysis, formulas, pivot tables and dashboards."},
    {"name": "Power BI", "category": "tools", "description": "Interactive business dashboards using DAX and data models."},
    {"name": "Tableau", "category": "tools", "description": "Visual analytics and calculated fields in Tableau."},
    {"name": "Git & GitHub", "category": "tools", "description": "Version control, branching and collaborative code review."},
    {"name": "Communication", "category": "soft_skills", "description": "Explaining work clearly to technical and non-technical audiences."},
    {"name": "Interview Preparation", "category": "career", "description": "Structured practice for HR, technical and case interviews."},
    {"name": "System Design", "category": "computer_science", "description": "Designing reliable APIs, data models and scalable services."},
    {"name": "React", "category": "programming", "description": "Component-driven frontend development with modern React."},
    {"name": "TypeScript", "category": "programming", "description": "Type-safe JavaScript for maintainable applications."},
    {"name": "JavaScript", "category": "programming", "description": "Core language for interactive web interfaces."},
    {"name": "HTML & CSS", "category": "programming", "description": "Semantic markup and responsive, accessible styling."},
    {"name": "Java", "category": "programming", "description": "Object-oriented programming used in enterprise backends."},
    {"name": "Machine Learning", "category": "data", "description": "Supervised and unsupervised model fundamentals."},
    {"name": "Pandas", "category": "data", "description": "Data cleaning and transformation with Python DataFrames."},
    {"name": "NumPy", "category": "data", "description": "Numerical computing and vectorised operations in Python."},
    {"name": "FastAPI", "category": "programming", "description": "Typed Python REST APIs with automatic documentation."},
    {"name": "Data Engineering", "category": "data", "description": "Pipelines, batch/stream processing and warehouse modelling."},
    {"name": "Cloud Fundamentals", "category": "cloud", "description": "Core compute, storage, IAM and deployment concepts."},
    {"name": "Linux", "category": "tools", "description": "Shell navigation, permissions and server basics."},
    {"name": "Problem Solving", "category": "computer_science", "description": "Structured debugging and analytical thinking."},
    {"name": "Docker", "category": "tools", "description": "Containerising applications for repeatable deployment."},
    {"name": "Testing & QA", "category": "computer_science", "description": "Test plans, API testing, automation and defect reporting."},
    {"name": "Business Analysis", "category": "business", "description": "Requirement gathering, process mapping and stakeholder communication."},
]

ROLE_SKILLS: dict[str, list[str]] = {
    "data analyst": ["SQL", "Excel", "Power BI", "Python", "Statistics", "Data Analytics", "Communication"],
    "business analyst": ["Excel", "SQL", "Business Analysis", "Data Analytics", "Power BI", "Communication"],
    "data scientist": ["Python", "Statistics", "Machine Learning", "Pandas", "NumPy", "SQL", "Data Analytics"],
    "data engineer": ["Python", "SQL", "Data Engineering", "Cloud Fundamentals", "Git & GitHub", "Linux"],
    "python developer": ["Python", "SQL", "FastAPI", "Data Structures & Algorithms", "Git & GitHub", "Problem Solving"],
    "frontend developer": ["JavaScript", "TypeScript", "React", "HTML & CSS", "Git & GitHub", "Problem Solving"],
    "backend developer": ["Python", "FastAPI", "SQL", "System Design", "Git & GitHub", "Docker"],
    "software developer": ["Data Structures & Algorithms", "Git & GitHub", "SQL", "Problem Solving", "System Design", "Communication"],
    "qa tester": ["Testing & QA", "SQL", "Problem Solving", "Git & GitHub", "Communication"],
    "power bi developer": ["Power BI", "SQL", "Excel", "Data Analytics", "Statistics"],
    "tableau analyst": ["Tableau", "SQL", "Excel", "Data Analytics", "Statistics"],
    "machine learning": ["Python", "Machine Learning", "Statistics", "Pandas", "NumPy", "SQL"],
    "intern": ["Communication", "Python", "SQL", "Git & GitHub", "Problem Solving", "Interview Preparation"],
    "government": ["Interview Preparation", "Communication", "Statistics", "Problem Solving"],
    "banking": ["Interview Preparation", "Communication", "Statistics", "Excel"],
    "default": ["Python", "SQL", "Git & GitHub", "Data Structures & Algorithms", "Communication", "Interview Preparation"],
}

LEARNING_RESOURCES: dict[str, list[dict[str, Any]]] = {
    "Python": [
        {"title": "Python Official Tutorial", "url": "https://docs.python.org/3/tutorial/", "free": True},
        {"title": "freeCodeCamp Scientific Computing with Python", "url": "https://www.freecodecamp.org/learn/scientific-computing-with-python/", "free": True},
    ],
    "SQL": [
        {"title": "SQLBolt interactive lessons", "url": "https://sqlbolt.com/", "free": True},
        {"title": "Mode SQL Tutorial", "url": "https://mode.com/sql-tutorial/", "free": True},
    ],
    "Data Structures & Algorithms": [
        {"title": "NeetCode Roadmap", "url": "https://neetcode.io/roadmap", "free": True},
        {"title": "CP-Algorithms", "url": "https://cp-algorithms.com/", "free": True},
    ],
    "Data Analytics": [
        {"title": "Kaggle Learn", "url": "https://www.kaggle.com/learn", "free": True},
        {"title": "Microsoft Learn data training", "url": "https://learn.microsoft.com/training/paths/", "free": True},
    ],
    "Statistics": [
        {"title": "Khan Academy Statistics & Probability", "url": "https://www.khanacademy.org/math/statistics-probability", "free": True},
        {"title": "StatQuest YouTube", "url": "https://www.youtube.com/@statquest", "free": True},
    ],
    "Excel": [
        {"title": "Microsoft Excel training", "url": "https://support.microsoft.com/excel", "free": True},
        {"title": "Excel Easy tutorials", "url": "https://www.excel-easy.com/", "free": True},
    ],
    "Power BI": [
        {"title": "Microsoft Learn Power BI", "url": "https://learn.microsoft.com/power-bi/", "free": True},
        {"title": "Power BI community", "url": "https://community.fabric.microsoft.com/", "free": True},
    ],
    "Tableau": [
        {"title": "Tableau free training videos", "url": "https://www.tableau.com/learn/training", "free": True},
    ],
    "Git & GitHub": [
        {"title": "Pro Git book", "url": "https://git-scm.com/book/en/v2", "free": True},
        {"title": "GitHub Skills", "url": "https://skills.github.com/", "free": True},
    ],
    "Communication": [
        {"title": "Wharton Communication Skills (audit free)", "url": "https://www.coursera.org/learn/wharton-communication-skills", "free": True},
    ],
    "Interview Preparation": [
        {"title": "Pramp peer mock interviews", "url": "https://www.pramp.com/", "free": True},
        {"title": "InterviewBit practice", "url": "https://www.interviewbit.com/", "free": True},
    ],
    "System Design": [
        {"title": "System Design Primer", "url": "https://github.com/donnemartin/system-design-primer", "free": True},
        {"title": "roadmap.sh System Design", "url": "https://roadmap.sh/system-design", "free": True},
    ],
    "React": [
        {"title": "React official learn guide", "url": "https://react.dev/learn", "free": True},
        {"title": "freeCodeCamp React course", "url": "https://www.freecodecamp.org/learn/front-end-development-libraries/", "free": True},
    ],
    "TypeScript": [
        {"title": "TypeScript Handbook", "url": "https://www.typescriptlang.org/docs/handbook/intro.html", "free": True},
    ],
    "JavaScript": [
        {"title": "javascript.info", "url": "https://javascript.info/", "free": True},
    ],
    "HTML & CSS": [
        {"title": "MDN Learn Web Development", "url": "https://developer.mozilla.org/docs/Learn", "free": True},
    ],
    "Java": [
        {"title": "dev.java tutorials", "url": "https://dev.java/learn/", "free": True},
    ],
    "Machine Learning": [
        {"title": "Kaggle Intro to Machine Learning", "url": "https://www.kaggle.com/learn/intro-to-machine-learning", "free": True},
        {"title": "fast.ai Practical Deep Learning", "url": "https://course.fast.ai/", "free": True},
    ],
    "Pandas": [
        {"title": "Pandas 10-minute guide", "url": "https://pandas.pydata.org/docs/user_guide/10min.html", "free": True},
    ],
    "NumPy": [
        {"title": "NumPy Learn", "url": "https://numpy.org/learn/", "free": True},
    ],
    "FastAPI": [
        {"title": "FastAPI Tutorial", "url": "https://fastapi.tiangolo.com/tutorial/", "free": True},
    ],
    "Data Engineering": [
        {"title": "Data Engineering Zoomcamp", "url": "https://github.com/DataTalksClub/data-engineering-zoomcamp", "free": True},
    ],
    "Cloud Fundamentals": [
        {"title": "AWS Skill Builder free courses", "url": "https://skillbuilder.aws/", "free": True},
        {"title": "Google Cloud Skills Boost", "url": "https://www.cloudskillsboost.google/", "free": True},
    ],
    "Linux": [
        {"title": "Linux Journey", "url": "https://linuxjourney.com/", "free": True},
    ],
    "Problem Solving": [
        {"title": "HackerRank Problem Solving", "url": "https://www.hackerrank.com/domains/problem-solving", "free": True},
    ],
    "Docker": [
        {"title": "Docker Getting Started", "url": "https://docs.docker.com/get-started/", "free": True},
    ],
    "Testing & QA": [
        {"title": "Ministry of Testing resources", "url": "https://www.ministryoftesting.com/", "free": True},
    ],
    "Business Analysis": [
        {"title": "IIBA business analysis overview", "url": "https://www.iiba.org/career-resources/a-business-analysis-professionals-foundation-for-success/", "free": True},
    ],
}

RESUME_SKILL_KEYWORDS = [
    "python", "sql", "excel", "power bi", "tableau", "pandas", "numpy", "react", "typescript",
    "javascript", "java", "fastapi", "django", "flask", "node.js", "git", "github", "docker",
    "kubernetes", "aws", "azure", "gcp", "machine learning", "deep learning", "scikit-learn",
    "tensorflow", "pytorch", "statistics", "data analysis", "data analytics", "data engineering",
    "html", "css", "tailwind", "rest api", "linux", "figma", "communication", "leadership",
    "problem solving", "testing", "selenium", "manual testing", "automation", "postgresql",
    "mysql", "mongodb", "spark", "hadoop", "airflow", "dbt", "looker", "qlik", "vba",
]
