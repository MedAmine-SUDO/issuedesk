import hashlib
import json
import sqlite3
import zipfile
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient
from issuedesk.app import create_app

from scripts.backup import create_backup
from scripts.reset_password import reset_owner

FIELDS = (
    "project_id",
    "title",
    "description",
    "type",
    "status",
    "priority",
    "severity",
    "labels",
    "steps",
    "expected",
    "actual",
    "environment",
    "verification",
    "milestone_id",
    "version",
)


def payload(issue, **changes):
    return {**{key: issue[key] for key in FIELDS}, **changes}


def walk(owner, issue, *statuses, **changes):
    """Move an issue through statuses in order, applying changes on the first step."""
    for status in statuses:
        issue = owner.put("/api/issues/" + issue["id"], json=payload(issue, status=status, **changes)).json()
        changes = {}
    return issue


PASSED = "[x] Page loads"


def test_setup_only_once_and_bootstrap_is_real_work(client):
    assert client.get("/api/auth/status").json() == {"needs_setup": True}
    response = client.post(
        "/api/auth/setup",
        json={"name": "Owner", "email": "owner@example.test", "password": "long-test-password"},
    )
    assert response.status_code == 201
    assert "HttpOnly" in response.headers["set-cookie"]
    assert "SameSite=strict" in response.headers["set-cookie"]
    assert client.get("/api/auth/status").json() == {"needs_setup": False}
    assert (
        client.post(
            "/api/auth/setup",
            json={"name": "Other", "email": "other@example.test", "password": "long-test-password"},
        ).status_code
        == 409
    )
    issues = client.get("/api/issues").json()
    assert len(issues) == 14
    assert all(i["status"] in ("planned", "backlog") for i in issues)
    assert client.get("/api/projects").json()[0]["prefix"] == "DESK"


def test_authentication_and_csrf(client, owner):
    with TestClient(create_app(client.data_dir)) as anonymous:
        assert anonymous.get("/api/projects").status_code == 401
        assert anonymous.get("/api/export").status_code == 401
    csrf = owner.headers.pop("X-CSRF-Token")
    assert owner.post("/api/projects", json={"name": "Bad", "prefix": "BAD"}).status_code == 403
    owner.headers["X-CSRF-Token"] = csrf
    assert owner.post("/api/projects", json={"name": "Good", "prefix": "OK"}).status_code == 201
    assert owner.post("/api/auth/logout").status_code == 204
    assert owner.get("/api/auth/me").status_code == 401
    assert (
        owner.post(
            "/api/auth/login", json={"email": "owner@example.test", "password": "wrong-password-123"}
        ).status_code
        == 401
    )
    result = owner.post(
        "/api/auth/login", json={"email": "owner@example.test", "password": "test-only-password"}
    )
    assert result.status_code == 200
    assert owner.get("/api/auth/me").json()["name"] == "Test Owner"


def test_disallowed_origin_cannot_setup_or_write(client):
    result = client.post(
        "/api/auth/setup",
        headers={"Origin": "https://attacker.invalid"},
        json={"name": "X", "email": "x@example.test", "password": "long-test-password"},
    )
    assert result.status_code == 403
    assert client.get("/api/auth/status").json()["needs_setup"]


def test_session_expiration(owner):
    with sqlite3.connect(owner.data_dir / "issuedesk.sqlite3") as db:
        db.execute("UPDATE sessions SET expires_at=0")
    assert owner.get("/api/auth/me").status_code == 401


def test_login_rate_limit(owner):
    for _ in range(10):
        assert (
            owner.post(
                "/api/auth/login", json={"email": "missing@example.test", "password": "wrong-long-password"}
            ).status_code
            == 401
        )
    assert (
        owner.post(
            "/api/auth/login", json={"email": "owner@example.test", "password": "test-only-password"}
        ).status_code
        == 429
    )


def test_project_prefix_and_number_allocation(owner, project):
    assert owner.post("/api/projects", json={"name": "Duplicate", "prefix": "APP"}).status_code == 409
    assert owner.post("/api/projects", json={"name": "Invalid", "prefix": "bad prefix"}).status_code == 422

    def create(number):
        return owner.post(
            "/api/issues", json={"project_id": project["id"], "title": f"Issue {number}"}
        ).json()

    with ThreadPoolExecutor(max_workers=4) as pool:
        records = list(pool.map(create, range(12)))
    assert sorted(i["number"] for i in records) == list(range(1, 13))
    assert len({i["key"] for i in records}) == 12


def test_issue_workflow_evidence_and_stale_edit(owner, issue):
    start = issue
    issue = walk(owner, issue, "backlog", "in_progress", "verification", steps=PASSED)
    done = walk(owner, issue, "done")
    assert done["status"] == "done"
    assert done["version"] == 5
    assert owner.put("/api/issues/" + issue["id"], json=payload(start, title="Stale")).status_code == 409
    reopened = owner.put("/api/issues/" + issue["id"], json=payload(done, status="in_progress")).json()
    assert reopened["version"] == 6
    detail = owner.get("/api/issues/" + issue["id"]).json()
    assert len(detail["activity"]) == 6
    assert detail["activity"][1]["action"] == "updated"
    assert detail["steps"] == PASSED


@pytest.mark.parametrize(
    "change",
    [
        {"title": "   "},
        {"type": "unknown"},
        {"priority": "extreme"},
        {"status": "closed"},
        {"severity": "invalid"},
        {"labels": ["a" * 41]},
        {"workspace_id": "untrusted"},
    ],
)
def test_invalid_issue_fields_rejected(owner, project, change):
    result = owner.post("/api/issues", json={"project_id": project["id"], "title": "Valid title", **change})
    assert result.status_code == 422
    assert owner.get("/api/issues").json() == []


def test_milestones_must_belong_to_same_project(owner, project, issue):
    other = owner.post("/api/projects", json={"name": "Other", "prefix": "OTHER"}).json()
    milestone = owner.post(f"/api/projects/{other['id']}/milestones", json={"name": "Beta"}).json()
    assert (
        owner.put("/api/issues/" + issue["id"], json=payload(issue, milestone_id=milestone["id"])).status_code
        == 422
    )
    milestone = owner.post(
        f"/api/projects/{project['id']}/milestones", json={"name": "Beta", "due_date": "2027-01-01"}
    ).json()
    issue = walk(owner, issue, "backlog", "in_progress", "verification", steps=PASSED, milestone_id=milestone["id"])
    result = walk(owner, issue, "done")
    assert result["milestone_id"] == milestone["id"]
    progress = owner.get(f"/api/projects/{project['id']}/milestones").json()[0]
    assert progress["total"] == 1 and progress["completed"] == 1


def test_cannot_move_issue_by_editing_project(owner, issue):
    other = owner.post("/api/projects", json={"name": "Other", "prefix": "OTHER"}).json()
    assert (
        owner.put("/api/issues/" + issue["id"], json=payload(issue, project_id=other["id"])).status_code
        == 422
    )


def test_project_archive_keeps_data_and_restore(owner, project, issue):
    archive = {"name": project["name"], "description": project["description"], "archived": True}
    assert owner.put("/api/projects/" + project["id"], json=archive).status_code == 200
    assert owner.get("/api/issues").json() == []
    assert owner.get("/api/issues/" + issue["id"]).status_code == 200
    assert (
        owner.post("/api/issues", json={"project_id": project["id"], "title": "Blocked"}).status_code == 409
    )
    assert owner.put("/api/issues/" + issue["id"], json=payload(issue, title="Blocked")).status_code == 409
    assert len(owner.get("/api/export").json()["issues"]) == 1
    archive["archived"] = False
    assert owner.put("/api/projects/" + project["id"], json=archive).status_code == 200
    assert len(owner.get("/api/issues").json()) == 1


def test_comments_attachments_and_export(owner, issue):
    path = "/api/issues/" + issue["id"]
    assert owner.post(path + "/comments", json={"body": "   "}).status_code == 422
    assert owner.post(path + "/comments", json={"body": "<script>plain text</script>"}).status_code == 201
    uploaded = owner.post(
        path + "/attachments", files={"file": ("../../evidence.txt", b"Example evidence", "text/plain")}
    )
    assert uploaded.status_code == 201
    attachment_id = uploaded.json()["id"]
    result = owner.get("/api/attachments/" + attachment_id)
    assert result.content == b"Example evidence"
    assert "attachment;" in result.headers["content-disposition"]
    assert result.headers["x-content-type-options"] == "nosniff"
    assert (
        owner.post(path + "/attachments", files={"file": ("x.html", b"<script/>", "text/html")}).status_code
        == 422
    )
    detail = owner.get(path).json()
    assert detail["attachments"][0]["filename"] == "evidence.txt"
    assert len(detail["comments"]) == 1
    exported = owner.get("/api/export").json()
    assert len(exported["issues"][0]["comments"]) == 1
    assert len(exported["issues"][0]["attachments"]) == 1
    assert "password_hash" not in json.dumps(exported)
    assert "token_hash" not in json.dumps(exported)


def test_large_upload_rejected(owner, issue):
    result = owner.post(
        "/api/issues/" + issue["id"] + "/attachments",
        files={"file": ("big.txt", b"x" * (10 * 1024 * 1024 + 1), "text/plain")},
    )
    assert result.status_code == 413
    assert list((owner.data_dir / "uploads").iterdir()) == []


def test_workspace_isolation_including_files_and_exports(owner, issue):
    attachment = owner.post(
        "/api/issues/" + issue["id"] + "/attachments",
        files={"file": ("private.txt", b"private", "text/plain")},
    ).json()
    with sqlite3.connect(owner.data_dir / "issuedesk.sqlite3") as db:
        db.execute("INSERT INTO workspaces VALUES('foreign','Other workspace','2026-12-03')")
        db.execute(
            "INSERT INTO projects(id,workspace_id,name,prefix,created_at) VALUES('foreign-project','foreign','Other','HID','2026-12-03')"
        )
        db.execute("UPDATE projects SET workspace_id=? WHERE id=?", ("foreign", issue["project_id"]))
    assert owner.get("/api/issues/" + issue["id"]).status_code == 404
    assert owner.put("/api/issues/" + issue["id"], json=payload(issue)).status_code == 404
    assert (
        owner.post("/api/issues/" + issue["id"] + "/comments", json={"body": "Unauthorized"}).status_code
        == 404
    )
    assert (
        owner.post(
            "/api/issues/" + issue["id"] + "/attachments", files={"file": ("x.txt", b"x", "text/plain")}
        ).status_code
        == 404
    )
    assert owner.get("/api/attachments/" + attachment["id"]).status_code == 404
    assert owner.get("/api/projects/" + issue["project_id"] + "/milestones").status_code == 404
    assert owner.get("/api/issues", params={"project_id": issue["project_id"]}).status_code == 404
    assert owner.get("/api/issues").json() == []
    assert owner.get("/api/export").json()["issues"] == []
    assert owner.get("/api/export").json()["projects"] == []


def test_restart_preserves_state(owner, issue):
    with TestClient(create_app(owner.data_dir)) as restarted:
        result = restarted.post(
            "/api/auth/login", json={"email": "owner@example.test", "password": "test-only-password"}
        )
        assert result.status_code == 200
        assert restarted.get("/api/issues/" + issue["id"]).json()["title"] == issue["title"]


def test_backup_restore_keeps_evidence_and_revokes_snapshot_sessions(owner, issue, tmp_path):
    owner.post("/api/issues/" + issue["id"] + "/comments", json={"body": "Recovery evidence"})
    uploaded = owner.post(
        "/api/issues/" + issue["id"] + "/attachments",
        files={"file": ("proof.txt", b"Restored evidence", "text/plain")},
    ).json()
    backup = create_backup(owner.data_dir, tmp_path / "backups")
    digest = hashlib.sha256(backup.read_bytes()).hexdigest()
    assert backup.with_suffix(".zip.sha256").read_text().startswith(digest)
    restored = tmp_path / "restored"
    with zipfile.ZipFile(backup) as bundle:
        bundle.extractall(restored)
    with sqlite3.connect(restored / "issuedesk.sqlite3") as db:
        assert db.execute("SELECT COUNT(*) FROM sessions").fetchone()[0] == 0
    assert owner.get("/api/auth/me").status_code == 200  # live sessions were not changed
    with TestClient(create_app(restored)) as recovered:
        result = recovered.post(
            "/api/auth/login", json={"email": "owner@example.test", "password": "test-only-password"}
        )
        assert result.status_code == 200
        assert (
            recovered.get("/api/issues/" + issue["id"]).json()["comments"][0]["body"] == "Recovery evidence"
        )
        assert recovered.get("/api/attachments/" + uploaded["id"]).content == b"Restored evidence"


def test_password_recovery_revokes_existing_sessions(owner):
    reset_owner(owner.data_dir / "issuedesk.sqlite3", "owner@example.test", "a-new-test-password")
    assert owner.get("/api/auth/me").status_code == 401
    assert (
        owner.post(
            "/api/auth/login", json={"email": "owner@example.test", "password": "test-only-password"}
        ).status_code
        == 401
    )
    assert (
        owner.post(
            "/api/auth/login", json={"email": "owner@example.test", "password": "a-new-test-password"}
        ).status_code
        == 200
    )


def test_password_whitespace_is_preserved(client):
    password = "  deliberate spaces  "
    assert (
        client.post(
            "/api/auth/setup",
            json={
                "name": "Owner",
                "email": "owner@example.test",
                "password": password,
                "seed_backlog": False,
            },
        ).status_code
        == 201
    )
    result = client.post("/api/auth/login", json={"email": "owner@example.test", "password": password})
    assert result.status_code == 200
    assert (
        client.post(
            "/api/auth/login", json={"email": "owner@example.test", "password": password.strip()}
        ).status_code
        == 401
    )


def test_project_color_can_be_changed(owner, project):
    url = f"/api/projects/{project['id']}"
    changed = owner.put(url, json={"name": "Example app", "color": "#e2557a"})
    assert changed.status_code == 200 and changed.json()["color"] == "#e2557a"
    kept = owner.put(url, json={"name": "Renamed"})
    assert kept.json()["color"] == "#e2557a"
    assert owner.put(url, json={"name": "x", "color": "red"}).status_code == 422


def test_stats_track_flow_quality_and_csv(owner, project, issue):
    current = issue
    current = walk(owner, current, "backlog", "in_progress", "verification", "done", steps=PASSED)
    current = walk(owner, current, "in_progress", "verification", "done")
    assert current["status"] == "done"
    owner.post("/api/issues", json={"project_id": project["id"], "title": "Open bug"})

    data = owner.get("/api/stats").json()
    assert data["totals"]["created"] == 2 and data["totals"]["done"] == 1 and data["totals"]["open"] == 1
    assert data["cycle_time_hours"]["count"] == 1 and data["work_time_hours"]["count"] == 1
    assert data["quality"] == {
        "verified_pct": 100.0,
        "with_evidence_files_pct": 0.0,
        "reopen_rate_pct": 100.0,
        "bugs_fixed": 1,
        "regressions": 1,
    }
    assert data["by_project"] == [{"project": "Example app", "created": 2, "done": 1, "open": 1}]
    assert sum(w["done"] for w in data["weekly"]) == 1

    assert owner.get(f"/api/stats?project_id={project['id']}&days=30").status_code == 200
    assert owner.get("/api/stats?project_id=nope").status_code == 404
    csv_text = owner.get("/api/stats/issues.csv").text
    assert csv_text.splitlines()[0].startswith("key,project,title") and "APP-1" in csv_text


def test_stats_backfill_from_existing_activity(client, owner, issue):
    current = owner.put(f"/api/issues/{issue['id']}", json=payload(issue, status="planned")).json()
    db = sqlite3.connect(client.data_dir / "issuedesk.sqlite3")
    db.execute("DELETE FROM status_changes")
    db.commit()
    db.close()
    with TestClient(create_app(client.data_dir)):
        rows = (
            sqlite3.connect(client.data_dir / "issuedesk.sqlite3")
            .execute("SELECT from_status,to_status FROM status_changes ORDER BY created_at")
            .fetchall()
        )
    assert rows == [(None, "inbox"), ("inbox", "planned")] and current["status"] == "planned"


def test_done_gate_and_allowed_moves(owner, issue):
    url = "/api/issues/" + issue["id"]
    jump = owner.put(url, json=payload(issue, status="done"))
    assert jump.status_code == 422 and "can't move" in jump.json()["detail"]
    issue = walk(owner, issue, "backlog", "in_progress", "verification", steps="[x] a\n[ ] b")
    unticked = owner.put(url, json=payload(issue, status="done"))
    assert unticked.status_code == 422 and "Tick every check" in unticked.json()["detail"]
    failed = owner.put(url, json=payload(issue, steps="[x] a\n[!] b — broke")).json()
    assert failed["status"] == "in_progress"
    assert owner.post("/api/issues", json={"project_id": issue["project_id"], "title": "x", "status": "done"}).status_code == 422
