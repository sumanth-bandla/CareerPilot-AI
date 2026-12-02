"""Authentication, profile and preference contract tests."""

from __future__ import annotations

from fastapi.testclient import TestClient

COMPLETE_PROFILE = {
    "full_name": "Asha Rao",
    "education_qualification": "Bachelor's degree",
    "degree": "B.Tech",
    "specialization": "Computer Science",
    "college_name": "Example Institute of Technology",
    "graduation_year": 2026,
    "cgpa": 8.1,
    "skills": ["Python", "SQL", "Power BI", "Git & GitHub"],
    "programming_languages": ["Python"],
    "tools": ["Power BI"],
    "preferred_roles": ["Data Analyst"],
    "preferred_locations": ["Hyderabad"],
    "work_mode": "hybrid",
    "onboarding_completed": True,
    "projects": [
        {
            "title": "Sales analytics dashboard",
            "description": "Built a dashboard that reduced weekly reporting time.",
            "tech_stack": ["Python", "Power BI", "SQL"],
        }
    ],
}


def test_health_and_runtime_config_are_public(client: TestClient) -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"
    assert body["demo_opportunities"] > 0
    assert body["integrations"]["gemini"] is False
    assert health.headers["x-content-type-options"] == "nosniff"
    assert health.headers["cache-control"] == "no-store"

    config = client.get("/api/config/status")
    assert config.status_code == 200
    payload = config.json()
    assert payload["integrations"]["demo_auth"] is True
    assert payload["integrations"]["database"] == "sqlite"
    assert sum(payload["scoring_weights"].values()) > 0
    assert any("GEMINI_API_KEY" in item for item in payload["required_setup"])


def test_protected_routes_require_auth(client: TestClient) -> None:
    response = client.get("/api/auth/me")
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert client.get("/api/opportunities").status_code == 401
    assert client.get("/api/profile", headers={"Authorization": "Bearer not-a-jwt"}).status_code == 401


def test_demo_login_me_and_validation(client: TestClient) -> None:
    invalid = client.post("/api/auth/demo-session", json={"email": "not-an-email", "name": "A"})
    assert invalid.status_code == 422
    assert invalid.json()["detail"] == "Request validation failed."
    assert invalid.json()["errors"][0]["field"].startswith("body.email")

    response = client.post(
        "/api/auth/demo-session",
        json={"email": "demo-user@example.com", "name": "Demo User"},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["demo"] is True
    assert payload["token_type"] == "bearer"
    assert payload["user"]["email"] == "demo-user@example.com"
    assert payload["user"]["is_demo"] is True

    headers = {"Authorization": f"Bearer {payload['access_token']}"}
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["name"] == "Demo User"
    assert me.json()["onboarding_completed"] is False
    assert me.json()["is_demo"] is True


def test_profile_update_completion_and_household(client: TestClient, auth: dict[str, str]) -> None:
    initial = client.get("/api/profile", headers=auth)
    assert initial.status_code == 200
    assert initial.json()["profile_completion"] < 50

    updated = client.put("/api/profile", headers=auth, json=COMPLETE_PROFILE)
    assert updated.status_code == 200, updated.text
    profile = updated.json()
    assert profile["full_name"] == "Asha Rao"
    assert profile["onboarding_completed"] is True
    assert profile["profile_completion"] >= 80
    assert profile["projects"][0]["title"] == "Sales analytics dashboard"
    assert profile["skills"] == ["Python", "SQL", "Power BI", "Git & GitHub"]

    me = client.get("/api/auth/me", headers=auth)
    assert me.json()["onboarding_completed"] is True
    assert me.json()["profile_completion"] >= 80


def test_profile_validation_rejects_impossible_values(client: TestClient, auth: dict[str, str]) -> None:
    for payload in (
        {"graduation_year": 1800},
        {"cgpa": 12},
        {"work_mode": "sometimes"},
        {"projects": [{"title": "", "tech_stack": []}]},
    ):
        response = client.put("/api/profile", headers=auth, json=payload)
        assert response.status_code == 422, payload


def test_onboarding_cannot_be_forced_without_core_fields(client: TestClient, auth: dict[str, str]) -> None:
    response = client.put(
        "/api/profile",
        headers=auth,
        json={"full_name": "Only A Name", "onboarding_completed": True},
    )
    assert response.status_code == 200
    assert response.json()["onboarding_completed"] is False


def test_profile_isolation_between_users(client: TestClient, auth_factory) -> None:
    first = auth_factory()
    second = auth_factory()
    client.put("/api/profile", headers=first, json={"full_name": "First User"})
    client.put("/api/profile", headers=second, json={"full_name": "Second User"})

    assert client.get("/api/profile", headers=first).json()["full_name"] == "First User"
    assert client.get("/api/profile", headers=second).json()["full_name"] == "Second User"


def test_preferences_defaults_and_weight_normalisation(client: TestClient, auth: dict[str, str]) -> None:
    defaults = client.get("/api/preferences", headers=auth)
    assert defaults.status_code == 200
    body = defaults.json()
    assert set(body["defaults"]) == {
        "skills",
        "education",
        "projects_experience",
        "role_relevance",
        "location",
        "graduation_year",
    }
    assert round(sum(body["weights"].values()), 1) == 100.0

    updated = client.put(
        "/api/preferences",
        headers=auth,
        json={
            "weights": {"skills": 90, "education": 10, "unknown_key": 999},
            "email_notifications": True,
            "reminder_days": 7,
        },
    )
    assert updated.status_code == 200
    payload = updated.json()
    assert payload["email_notifications"] is True
    assert payload["reminder_days"] == 7
    assert round(sum(payload["weights"].values()), 1) == 100.0
    assert payload["weights"]["skills"] > payload["weights"]["education"]

    bad = client.put("/api/preferences", headers=auth, json={"reminder_days": 0})
    assert bad.status_code == 422
