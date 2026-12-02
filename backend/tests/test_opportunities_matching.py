"""Discovery, filtering, detail, matching and saved-job tests."""

from __future__ import annotations

from datetime import date

from fastapi.testclient import TestClient


def test_seeded_catalogue_is_explicitly_demo(client: TestClient, auth: dict[str, str]) -> None:
    response = client.get("/api/opportunities?page_size=50", headers=auth)
    assert response.status_code == 200
    payload = response.json()
    assert payload["total"] >= 10
    assert payload["demo_data_present"] is True
    assert payload["pages"] >= 1
    assert len(payload["items"]) == min(payload["total"], 50)
    for item in payload["items"]:
        assert item["is_demo"] is True
        assert item["verification_status"] == "unverified"
        assert "DEMO SAMPLE" in item["description"]
        assert item["source_url"].startswith("https://")
        assert round(sum(payload["weights"].values()), 1) == 100.0

    verified_only = client.get("/api/opportunities?include_demo=false", headers=auth)
    assert verified_only.status_code == 200
    assert verified_only.json()["total"] == 0
    assert verified_only.json()["demo_data_present"] is False


def test_opportunity_filters_search_sort_and_categories(client: TestClient, auth: dict[str, str]) -> None:
    government = client.get("/api/opportunities?category=government", headers=auth)
    assert government.status_code == 200
    assert government.json()["items"]
    assert {item["category"] for item in government.json()["items"]} == {"government"}

    searched = client.get("/api/opportunities?q=python", headers=auth)
    assert searched.status_code == 200
    assert searched.json()["items"]
    assert all(
        "python" in " ".join(
            str(item.get(key) or "").lower()
            for key in ("title", "organization", "description", "location", "role_family")
        )
        for item in searched.json()["items"]
    )

    by_deadline = client.get("/api/opportunities?sort=deadline&page_size=50", headers=auth)
    assert by_deadline.status_code == 200
    deadlines = [item["deadline"] for item in by_deadline.json()["items"]]
    assert deadlines == sorted(deadlines)

    categories = client.get("/api/opportunities/categories", headers=auth)
    assert categories.status_code == 200
    keys = {row["key"] for row in categories.json()["categories"]}
    assert {"it_jobs", "internships", "government", "banking"} <= keys
    assert categories.json()["demo_data_present"] is True

    sources = client.get("/api/opportunities/sources", headers=auth)
    assert sources.status_code == 200
    assert len(sources.json()) >= 10
    assert all(row["base_url"].startswith("https://") for row in sources.json())

    invalid = client.get("/api/opportunities?category=aliens", headers=auth)
    assert invalid.status_code == 422
    assert "Unknown category" in invalid.json()["detail"]


def test_opportunity_detail_and_missing_record(
    client: TestClient,
    auth: dict[str, str],
    seeded_opportunity: dict,
) -> None:
    response = client.get(f"/api/opportunities/{seeded_opportunity['id']}", headers=auth)
    assert response.status_code == 200
    payload = response.json()
    assert payload["id"] == seeded_opportunity["id"]
    assert payload["is_demo"] is True
    assert payload["match"] is not None
    assert payload["match"]["eligibility"] in {
        "eligible",
        "possibly_eligible",
        "not_eligible",
        "insufficient_information",
    }
    assert 0 <= payload["match"]["relevance_score"] <= 100
    assert isinstance(payload["eligibility_rules"], list)
    assert payload["source"] is not None
    assert payload["source"]["base_url"].startswith("https://")
    assert "scoring_weights" in payload

    missing = client.get("/api/opportunities/does-not-exist", headers=auth)
    assert missing.status_code == 404


def test_recommended_returns_ranked_open_records(client: TestClient, auth: dict[str, str]) -> None:
    response = client.get("/api/opportunities/recommended?limit=5", headers=auth)
    assert response.status_code == 200
    payload = response.json()
    assert len(payload["items"]) <= 5
    assert payload["items"]
    assert payload["demo_data_present"] is True
    for item in payload["items"]:
        assert item["match"] is not None
        assert item["deadline"] is None or item["deadline"] >= date.today().isoformat()


def test_matching_analysis_persists_and_filters(
    client: TestClient,
    auth: dict[str, str],
    seeded_opportunity: dict,
) -> None:
    response = client.post(
        "/api/matching/analyze",
        headers=auth,
        json={"opportunity_ids": [seeded_opportunity["id"]]},
    )
    assert response.status_code == 200
    payload = response.json()
    assert len(payload["items"]) == 1
    match = payload["items"][0]["match"]
    assert match["opportunity_id"] == seeded_opportunity["id"]
    assert 0 <= match["relevance_score"] <= 100
    assert match["explanation"]
    assert payload["summary"]["total"] == 1

    results = client.get("/api/matching/results", headers=auth)
    assert results.status_code == 200
    assert results.json()["items"]
    assert results.json()["summary"]["total"] >= 1

    filtered = client.get("/api/matching/results?min_score=101", headers=auth)
    assert filtered.status_code == 422

    absent = client.post(
        "/api/matching/analyze",
        headers=auth,
        json={"opportunity_ids": ["missing-opportunity"]},
    )
    assert absent.status_code == 404


def test_matches_are_isolated_between_users(
    client: TestClient,
    auth_factory,
    seeded_opportunity: dict,
) -> None:
    first = auth_factory()
    second = auth_factory()
    analyzed = client.post(
        "/api/matching/analyze",
        headers=first,
        json={"opportunity_ids": [seeded_opportunity["id"]]},
    )
    assert analyzed.status_code == 200

    assert client.get("/api/matching/results", headers=first).json()["items"]
    second_results = client.get("/api/matching/results", headers=second)
    assert second_results.status_code == 200
    assert second_results.json()["items"] == []


def test_saved_jobs_lifecycle_and_ownership(
    client: TestClient,
    auth_factory,
    seeded_opportunity: dict,
) -> None:
    first = auth_factory()
    second = auth_factory()
    opportunity_id = seeded_opportunity["id"]

    first_save = client.post(f"/api/saved-jobs/{opportunity_id}", headers=first)
    assert first_save.status_code == 200
    assert first_save.json()["saved"] is True

    duplicate = client.post(f"/api/saved-jobs/{opportunity_id}", headers=first)
    assert duplicate.status_code == 200
    assert duplicate.json()["id"] == first_save.json()["id"]

    first_list = client.get("/api/saved-jobs", headers=first)
    assert first_list.status_code == 200
    assert first_list.json()["total"] == 1
    assert first_list.json()["items"][0]["opportunity"]["is_saved"] is True

    second_list = client.get("/api/saved-jobs", headers=second)
    assert second_list.status_code == 200
    assert second_list.json()["total"] == 0
    assert client.delete(f"/api/saved-jobs/{opportunity_id}", headers=second).status_code == 404

    removed = client.delete(f"/api/saved-jobs/{opportunity_id}", headers=first)
    assert removed.status_code == 200
    assert removed.json() == {"saved": False}
    assert client.delete(f"/api/saved-jobs/{opportunity_id}", headers=first).status_code == 404

    unknown = client.post("/api/saved-jobs/not-an-opportunity", headers=first)
    assert unknown.status_code == 404
