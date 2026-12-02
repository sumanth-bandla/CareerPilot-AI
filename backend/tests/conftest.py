"""Shared pytest fixtures.

The test suite always uses an isolated temporary SQLite database and disables
Gemini so tests never depend on external credentials or network access.
"""

from __future__ import annotations

import os
import tempfile
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest

TEST_ROOT = Path(tempfile.gettempdir()) / f"careerpilot-tests-{uuid.uuid4().hex}"
TEST_ROOT.mkdir(parents=True, exist_ok=True)
TEST_DB = TEST_ROOT / "careerpilot-test.db"
TEST_STORAGE = TEST_ROOT / "storage"

os.environ.update(
    {
        "ENVIRONMENT": "test",
        "DATABASE_URL": f"sqlite:///{TEST_DB.as_posix()}",
        "AUTO_CREATE_TABLES": "true",
        "SEED_DEMO_DATA": "true",
        "ALLOW_DEMO_AUTH": "true",
        "DEV_JWT_SECRET": "test-only-demo-secret-not-for-production",
        "SECRET_KEY": "test-only-secret-not-for-production",
        "GEMINI_API_KEY": "",
        "STORAGE_DIR": str(TEST_STORAGE),
        "RATE_LIMIT_PER_MINUTE": "100000",
    }
)

from fastapi.testclient import TestClient  # noqa: E402

from app.main import _buckets, app  # noqa: E402


@pytest.fixture(autouse=True)
def _reset_rate_limit_buckets() -> None:
    """Keep the production limiter enabled but isolate each test from it."""
    _buckets.clear()


@pytest.fixture(scope="session")
def client() -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def auth(client: TestClient) -> dict[str, str]:
    """Return headers for a fresh demo user."""
    return demo_headers(client)


@pytest.fixture()
def auth_factory(client: TestClient):
    """Return a callable that creates isolated demo users on demand."""

    def make(**kwargs) -> dict[str, str]:
        return demo_headers(client, **kwargs)

    return make


def demo_headers(
    client: TestClient,
    *,
    email: str | None = None,
    name: str = "Test Candidate",
) -> dict[str, str]:
    email = email or f"test-{uuid.uuid4().hex}@example.com"
    response = client.post(
        "/api/auth/demo-session",
        json={"email": email, "name": name},
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture(scope="session")
def seeded_opportunity(client: TestClient) -> dict:
    headers = demo_headers(client)
    response = client.get("/api/opportunities?page_size=1", headers=headers)
    assert response.status_code == 200, response.text
    items = response.json()["items"]
    assert items, "Demo seed data should create opportunities"
    return items[0]
