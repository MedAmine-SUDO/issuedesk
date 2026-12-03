import pytest
from fastapi.testclient import TestClient
from issuedesk.app import create_app


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(tmp_path)) as client:
        client.data_dir = tmp_path
        yield client


@pytest.fixture
def owner(client):
    result = client.post(
        "/api/auth/setup",
        json={
            "name": "Test Owner",
            "email": "owner@example.test",
            "password": "test-only-password",
            "workspace": "Test workspace",
            "seed_backlog": False,
        },
    )
    assert result.status_code == 201, result.text
    client.headers["X-CSRF-Token"] = result.json()["csrf"]
    return client


@pytest.fixture
def project(owner):
    result = owner.post("/api/projects", json={"name": "Example app", "prefix": "APP"})
    assert result.status_code == 201, result.text
    return result.json()


@pytest.fixture
def issue(owner, project):
    result = owner.post(
        "/api/issues",
        json={
            "project_id": project["id"],
            "title": "A reproducible bug",
            "steps": "Open the page",
            "expected": "A page",
            "actual": "An error",
            "labels": ["regression"],
        },
    )
    assert result.status_code == 201, result.text
    return result.json()
