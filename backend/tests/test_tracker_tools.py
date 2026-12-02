"""Applications, notifications, skills, roadmap and assistant tests."""

from __future__ import annotations

import uuid

from fastapi.testclient import TestClient


def test_application_tracker_crud_and_ownership(
    client: TestClient,
    auth_factory,
    seeded_opportunity: dict,
) -> None:
    first = auth_factory()
    second = auth_factory()

    created = client.post(
        "/api/applications",
        headers=first,
        json={
            "opportunity_id": seeded_opportunity["id"],
            "company": "Example Corp",
            "role": "Junior Data Analyst",
            "status": "applied",
            "applied_on": "2026-01-15",
            "follow_up_date": "2026-01-22",
            "notes": "Referred by a senior.",
        },
    )
    assert created.status_code == 201, created.text
    application = created.json()
    assert application["status"] == "applied"
    assert application["company"] == "Example Corp"

    listing = client.get("/api/applications", headers=first)
    assert listing.status_code == 200
    assert listing.json()["total"] == 1
    assert "applied" in listing.json()["statuses"]

    summary = client.get("/api/applications/summary", headers=first)
    assert summary.status_code == 200
    assert summary.json()["total"] == 1
    assert summary.json()["by_status"]["applied"] == 1

    fetched = client.get(f"/api/applications/{application['id']}", headers=first)
    assert fetched.status_code == 200
    assert fetched.json()["id"] == application["id"]

    updated = client.put(
        f"/api/applications/{application['id']}",
        headers=first,
        json={"status": "interview", "interview_date": "2026-02-01T10:00:00Z"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "interview"

    assert client.get(f"/api/applications/{application['id']}", headers=second).status_code == 404
    assert (
        client.put(
            f"/api/applications/{application['id']}",
            headers=second,
            json={"status": "rejected"},
        ).status_code
        == 404
    )
    assert client.delete(f"/api/applications/{application['id']}", headers=second).status_code == 404

    deleted = client.delete(f"/api/applications/{application['id']}", headers=first)
    assert deleted.status_code == 204
    assert client.get("/api/applications", headers=first).json()["total"] == 0


def test_application_validation_and_missing_opportunity(client: TestClient, auth: dict[str, str]) -> None:
    missing_fields = client.post("/api/applications", headers=auth, json={"role": "Analyst"})
    assert missing_fields.status_code == 422

    bad_status = client.post(
        "/api/applications",
        headers=auth,
        json={"company": "A", "role": "B", "status": "hired"},
    )
    assert bad_status.status_code == 422

    missing_opportunity = client.post(
        "/api/applications",
        headers=auth,
        json={"company": "A", "role": "B", "opportunity_id": "missing"},
    )
    assert missing_opportunity.status_code == 404


def test_notifications_are_created_read_and_isolated(
    client: TestClient,
    auth_factory,
    seeded_opportunity: dict,
) -> None:
    first = auth_factory()
    second = auth_factory()

    saved = client.post(f"/api/saved-jobs/{seeded_opportunity['id']}", headers=first)
    assert saved.status_code == 200

    notifications = client.get("/api/notifications", headers=first)
    assert notifications.status_code == 200
    payload = notifications.json()
    assert payload["unread_count"] >= 1
    assert payload["items"]
    notification = payload["items"][0]
    assert notification["title"]
    assert notification["created_at"]

    assert client.get("/api/notifications", headers=second).json()["unread_count"] == 0

    marked = client.put(f"/api/notifications/{notification['id']}/read", headers=first)
    assert marked.status_code == 200
    assert marked.json()["read_at"] is not None

    assert (
        client.put(f"/api/notifications/{notification['id']}/read", headers=second).status_code
        == 404
    )
    assert client.delete(f"/api/notifications/{notification['id']}", headers=second).status_code == 404

    all_read = client.put("/api/notifications/read-all", headers=first)
    assert all_read.status_code == 200
    assert all_read.json()["unread_count"] == 0

    deleted = client.delete(f"/api/notifications/{notification['id']}", headers=first)
    assert deleted.status_code == 204


def test_skills_catalogue_custom_skill_and_ownership(client: TestClient, auth_factory) -> None:
    first = auth_factory()
    second = auth_factory()

    catalogue = client.get("/api/skills", headers=first)
    assert catalogue.status_code == 200
    body = catalogue.json()
    assert body["catalog"]
    assert body["target_role"]
    assert body["required_skills"]
    assert body["daily_options"] == [30, 60, 90]

    skill_name = f"Test Skill {uuid.uuid4().hex[:10]}"
    created = client.post(
        "/api/skills",
        headers=first,
        json={"name": skill_name, "proficiency": 2, "target_proficiency": 4},
    )
    assert created.status_code == 201
    user_skill = created.json()
    assert user_skill["skill"]["name"] == skill_name

    duplicate = client.post(
        "/api/skills",
        headers=first,
        json={"name": skill_name, "proficiency": 3, "target_proficiency": 5},
    )
    assert duplicate.status_code == 201
    assert duplicate.json()["id"] == user_skill["id"]
    assert duplicate.json()["proficiency"] == 3

    assert client.delete(f"/api/skills/{user_skill['id']}", headers=second).status_code == 404
    assert client.delete(f"/api/skills/{user_skill['id']}", headers=first).status_code == 204

    invalid = client.post("/api/skills", headers=first, json={"proficiency": 2})
    assert invalid.status_code == 422


def test_roadmap_generation_progress_and_validation(client: TestClient, auth_factory) -> None:
    headers = auth_factory()
    generated = client.post(
        "/api/skills/roadmap",
        headers=headers,
        json={"target_role": "Data Analyst", "daily_minutes": 60},
    )
    assert generated.status_code == 200
    roadmap = generated.json()
    assert roadmap["target_role"]
    assert roadmap["plan"]["phases"]
    items = [item for phase in roadmap["plan"]["phases"] for item in phase["items"]]
    assert items
    assert roadmap["progress_percent"] == 0

    item_id = items[0]["id"]
    progress = client.put(
        "/api/skills/roadmap/progress",
        headers=headers,
        json={"item_id": item_id, "completed": True},
    )
    assert progress.status_code == 200
    assert progress.json()["progress_percent"] > 0
    assert item_id in progress.json()["completed_item_ids"]

    bad_item = client.put(
        "/api/skills/roadmap/progress",
        headers=headers,
        json={"item_id": "not-a-real-item", "completed": True},
    )
    assert bad_item.status_code == 404

    invalid_minutes = client.post(
        "/api/skills/roadmap",
        headers=headers,
        json={"target_role": "Data Analyst", "daily_minutes": 45},
    )
    assert invalid_minutes.status_code == 422


def test_assistant_fallback_and_conversation_ownership(client: TestClient, auth_factory) -> None:
    first = auth_factory()
    second = auth_factory()

    reply = client.post(
        "/api/assistant/chat",
        headers=first,
        json={"message": "What skills should I learn for a data analyst role?"},
    )
    assert reply.status_code == 200
    payload = reply.json()
    assert payload["provider"] == "rules_engine"
    assert payload["degraded"] is True
    assert payload["conversation_id"]
    assert "Local guidance mode" in payload["message"]
    assert payload["disclaimer"]

    conversation_id = payload["conversation_id"]
    conversation_list = client.get("/api/assistant/conversations", headers=first)
    assert conversation_list.status_code == 200
    assert [item["id"] for item in conversation_list.json()["items"]] == [conversation_id]

    messages = client.get(
        f"/api/assistant/conversations/{conversation_id}/messages",
        headers=first,
    )
    assert messages.status_code == 200
    assert [item["role"] for item in messages.json()["items"]] == ["user", "assistant"]

    assert (
        client.get(
            f"/api/assistant/conversations/{conversation_id}/messages",
            headers=second,
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/assistant/chat",
            headers=second,
            json={"message": "Continue", "conversation_id": conversation_id},
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/assistant/conversations/{conversation_id}",
            headers=second,
        ).status_code
        == 404
    )

    deleted = client.delete(
        f"/api/assistant/conversations/{conversation_id}",
        headers=first,
    )
    assert deleted.status_code == 200
    assert deleted.json() == {"deleted": True}
