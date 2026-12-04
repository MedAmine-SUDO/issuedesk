"""Single-owner local release. Membership-scoped resources prepare for future workspaces."""

import csv
import io
import json
import os
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import stats, workflow
from .db import connect, initialize
from .models import (
    CommentInput,
    Credentials,
    IssueInput,
    IssueUpdate,
    MilestoneInput,
    ProjectInput,
    ProjectUpdate,
    Setup,
)
from .security import hash_password, token_hash, verify_password


def now():
    return datetime.now(UTC).isoformat()


def uid():
    return uuid4().hex


def create_app(data_dir: Path | None = None):
    root = data_dir or Path(os.environ.get("ISSUEDESK_DATA_DIR", ".data"))
    database = root / "issuedesk.sqlite3"
    uploads = root / "uploads"
    allowed_origins = set(
        os.environ.get(
            "ISSUEDESK_ORIGINS",
            "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:8000,http://localhost:8000",
        ).split(",")
    )
    attempts: dict[str, list[float]] = {}

    @asynccontextmanager
    async def lifespan(app):
        initialize(database)
        with connect(database) as db:
            stats.backfill(db)
        uploads.mkdir(parents=True, exist_ok=True)
        yield

    app = FastAPI(title="IssueDesk API", version="0.1.0", lifespan=lifespan)

    @app.middleware("http")
    async def browser_security(request: Request, call_next):
        if request.method not in ("GET", "HEAD", "OPTIONS"):
            origin = request.headers.get("origin")
            if origin and origin not in allowed_origins:
                from fastapi.responses import JSONResponse

                return JSONResponse({"detail": "Origin is not allowed"}, status_code=403)
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "same-origin"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
            "img-src 'self' blob: data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
        )
        if request.url.path.startswith("/api"):
            response.headers["Cache-Control"] = "no-store"
        return response

    def session(request: Request):
        token = request.cookies.get("issuedesk_session", "")
        with connect(database) as db:
            row = db.execute(
                """SELECT s.*,u.name,u.email FROM sessions s JOIN users u ON u.id=s.user_id
                JOIN memberships m ON m.workspace_id=s.workspace_id AND m.user_id=s.user_id
                WHERE token_hash=? AND expires_at>?""",
                (token_hash(token), time.time()),
            ).fetchone()
        if row is None:
            raise HTTPException(401, "Sign in to your workspace")
        if request.method not in ("GET", "HEAD") and not secrets.compare_digest(
            request.headers.get("x-csrf-token", ""), row["csrf"]
        ):
            raise HTTPException(403, "Invalid request token; refresh and try again")
        return dict(row)

    def require_project(db, project_id, workspace_id):
        row = db.execute(
            "SELECT * FROM projects WHERE id=? AND workspace_id=?", (project_id, workspace_id)
        ).fetchone()
        if row is None:
            raise HTTPException(404, "Project not found")
        return dict(row)

    def require_issue(db, issue_id, workspace_id):
        row = db.execute(
            """SELECT i.*,p.prefix,p.name AS project_name,p.color AS project_color
            FROM issues i JOIN projects p ON i.project_id=p.id
            WHERE i.id=? AND p.workspace_id=?""",
            (issue_id, workspace_id),
        ).fetchone()
        if row is None:
            raise HTTPException(404, "Issue not found")
        result = dict(row)
        result["labels"] = json.loads(result["labels"])
        result["key"] = f"{result['prefix']}-{result['number']}"
        return result

    def audit(db, issue_id, user_id, action, detail):
        db.execute(
            "INSERT INTO activity VALUES(?,?,?,?,?,?)", (uid(), issue_id, user_id, action, detail, now())
        )

    def validate_issue(db, payload, workspace_id):
        project = require_project(db, payload.project_id, workspace_id)
        if project["archived"]:
            raise HTTPException(409, "Restore this project before changing its issues")
        if (
            payload.milestone_id
            and not db.execute(
                "SELECT id FROM milestones WHERE id=? AND project_id=?",
                (payload.milestone_id, payload.project_id),
            ).fetchone()
        ):
            raise HTTPException(422, "Milestone must belong to this project")
        return project

    def insert_issue(db, payload, user_id, workspace_id):
        project = validate_issue(db, payload, workspace_id)
        if payload.status == "done":
            raise HTTPException(422, "New tickets can't start as done")
        issue_id, stamp = uid(), now()
        values = payload.model_dump()
        values["labels"] = json.dumps(values["labels"])
        values.update(id=issue_id, number=project["next_number"], created_at=stamp, updated_at=stamp)
        columns = ",".join(values)
        db.execute(
            f"INSERT INTO issues ({columns}) VALUES ({','.join('?' for _ in values)})", tuple(values.values())
        )
        db.execute("UPDATE projects SET next_number=next_number+1 WHERE id=?", (payload.project_id,))
        audit(db, issue_id, user_id, "created", "Created the issue")
        stats.record(db, issue_id, None, payload.status, stamp)
        return require_issue(db, issue_id, workspace_id)

    def start_session(db, user_id, workspace_id, response):
        token, csrf = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
        db.execute("DELETE FROM sessions WHERE expires_at<=?", (time.time(),))
        db.execute(
            "INSERT INTO sessions VALUES(?,?,?,?,?)",
            (token_hash(token), user_id, workspace_id, csrf, time.time() + 60 * 60 * 24 * 7),
        )
        response.set_cookie(
            "issuedesk_session",
            token,
            httponly=True,
            samesite="strict",
            secure=os.environ.get("ISSUEDESK_SECURE_COOKIES") == "1",
            max_age=604800,
            path="/",
        )
        return {"csrf": csrf}

    @app.get("/api/health")
    def health():
        return {"status": "ok", "version": "0.1.0"}

    @app.get("/api/auth/status")
    def auth_status():
        with connect(database) as db:
            return {"needs_setup": not bool(db.execute("SELECT 1 FROM users LIMIT 1").fetchone())}

    @app.post("/api/auth/setup", status_code=201)
    def setup(payload: Setup, response: Response):
        with connect(database) as db:
            if db.execute("SELECT 1 FROM users LIMIT 1").fetchone():
                raise HTTPException(409, "Workspace is already configured")
            user_id, workspace_id, stamp = uid(), uid(), now()
            db.execute(
                "INSERT INTO users VALUES(?,?,?,?,?)",
                (user_id, payload.name, payload.email, hash_password(payload.password), stamp),
            )
            db.execute("INSERT INTO workspaces VALUES(?,?,?)", (workspace_id, payload.workspace, stamp))
            db.execute("INSERT INTO memberships VALUES(?,?,?)", (workspace_id, user_id, "owner"))
            if payload.seed_backlog:
                project_id = uid()
                db.execute(
                    "INSERT INTO projects(id,workspace_id,name,prefix,description,created_at) VALUES(?,?,?,?,?,?)",
                    (
                        project_id,
                        workspace_id,
                        "IssueDesk",
                        "DESK",
                        "The platform building itself. Real planned work.",
                        stamp,
                    ),
                )
                seed = json.loads(Path(__file__).with_name("backlog.json").read_text())
                for item in seed:
                    insert_issue(db, IssueInput(project_id=project_id, **item), user_id, workspace_id)
            return start_session(db, user_id, workspace_id, response)

    @app.post("/api/auth/login")
    def login(payload: Credentials, request: Request, response: Response):
        address = request.client.host if request.client else "unknown"
        recent = [t for t in attempts.get(address, []) if t > time.time() - 900]
        attempts[address] = recent
        if len(recent) >= 10:
            raise HTTPException(429, "Too many attempts; try again in 15 minutes")
        recent.append(time.time())
        with connect(database) as db:
            row = db.execute("SELECT * FROM users WHERE email=?", (payload.email,)).fetchone()
            # Run the same expensive operation for unknown accounts to reduce timing differences.
            valid = (
                verify_password(payload.password, row["password_hash"])
                if row
                else bool(hash_password(payload.password)) and False
            )
            if not valid:
                raise HTTPException(401, "Email or password is incorrect")
            workspace = db.execute(
                "SELECT workspace_id FROM memberships WHERE user_id=?", (row["id"],)
            ).fetchone()
            attempts.pop(address, None)
            return start_session(db, row["id"], workspace["workspace_id"], response)

    @app.get("/api/auth/me")
    def me(actor=Depends(session)):
        with connect(database) as db:
            workspace = db.execute(
                "SELECT name FROM workspaces WHERE id=?", (actor["workspace_id"],)
            ).fetchone()
        return {
            "name": actor["name"],
            "email": actor["email"],
            "workspace": workspace["name"],
            "csrf": actor["csrf"],
        }

    @app.post("/api/auth/logout", status_code=204)
    def logout(response: Response, actor=Depends(session)):
        with connect(database) as db:
            db.execute("DELETE FROM sessions WHERE token_hash=?", (actor["token_hash"],))
        response.delete_cookie("issuedesk_session", path="/")

    @app.get("/api/projects")
    def projects(actor=Depends(session)):
        with connect(database) as db:
            return [
                dict(r)
                for r in db.execute(
                    """SELECT p.*,COUNT(i.id) AS issue_count,
                SUM(CASE WHEN i.status NOT IN ('done','cancelled') THEN 1 ELSE 0 END) AS open_count
                FROM projects p LEFT JOIN issues i ON i.project_id=p.id
                WHERE p.workspace_id=? GROUP BY p.id ORDER BY p.created_at""",
                    (actor["workspace_id"],),
                )
            ]

    @app.post("/api/projects", status_code=201)
    def create_project(payload: ProjectInput, actor=Depends(session)):
        with connect(database) as db:
            project_id = uid()
            try:
                db.execute(
                    """INSERT INTO projects(id,workspace_id,name,prefix,description,color,created_at)
                    VALUES(?,?,?,?,?,?,?)""",
                    (
                        project_id,
                        actor["workspace_id"],
                        payload.name,
                        payload.prefix,
                        payload.description,
                        payload.color,
                        now(),
                    ),
                )
            except sqlite3.IntegrityError:
                raise HTTPException(409, "That project prefix is already in use") from None
            return require_project(db, project_id, actor["workspace_id"])

    @app.put("/api/projects/{project_id}")
    def update_project(project_id: str, payload: ProjectUpdate, actor=Depends(session)):
        with connect(database) as db:
            require_project(db, project_id, actor["workspace_id"])
            db.execute(
                "UPDATE projects SET name=?,description=?,archived=?,color=COALESCE(?,color) WHERE id=?",
                (payload.name, payload.description, payload.archived, payload.color, project_id),
            )
            return require_project(db, project_id, actor["workspace_id"])

    @app.get("/api/projects/{project_id}/milestones")
    def milestones(project_id: str, actor=Depends(session)):
        with connect(database) as db:
            require_project(db, project_id, actor["workspace_id"])
            return [
                dict(r)
                for r in db.execute(
                    """SELECT m.*,COUNT(i.id) AS total,
                SUM(CASE WHEN i.status='done' THEN 1 ELSE 0 END) AS completed
                FROM milestones m LEFT JOIN issues i ON i.milestone_id=m.id
                WHERE m.project_id=? GROUP BY m.id ORDER BY m.created_at""",
                    (project_id,),
                )
            ]

    @app.post("/api/projects/{project_id}/milestones", status_code=201)
    def create_milestone(project_id: str, payload: MilestoneInput, actor=Depends(session)):
        with connect(database) as db:
            project = require_project(db, project_id, actor["workspace_id"])
            if project["archived"]:
                raise HTTPException(409, "Restore this project first")
            milestone_id = uid()
            db.execute(
                "INSERT INTO milestones VALUES(?,?,?,?,?,?)",
                (
                    milestone_id,
                    project_id,
                    payload.name,
                    payload.description,
                    payload.due_date.isoformat() if payload.due_date else None,
                    now(),
                ),
            )
            return {"id": milestone_id, **payload.model_dump(mode="json"), "project_id": project_id}

    @app.get("/api/issues")
    def issues(project_id: str | None = None, actor=Depends(session)):
        with connect(database) as db:
            if project_id:
                require_project(db, project_id, actor["workspace_id"])
            rows = db.execute(
                """SELECT i.id FROM issues i JOIN projects p ON i.project_id=p.id
                WHERE p.workspace_id=? AND (? IS NULL OR p.id=?) AND p.archived=0
                ORDER BY i.updated_at DESC LIMIT 2000""",
                (actor["workspace_id"], project_id, project_id),
            ).fetchall()
            return [require_issue(db, r["id"], actor["workspace_id"]) for r in rows]

    @app.post("/api/issues", status_code=201)
    def create_issue(payload: IssueInput, actor=Depends(session)):
        with connect(database) as db:
            return insert_issue(db, payload, actor["user_id"], actor["workspace_id"])

    @app.get("/api/issues/{issue_id}")
    def issue_detail(issue_id: str, actor=Depends(session)):
        with connect(database) as db:
            result = require_issue(db, issue_id, actor["workspace_id"])
            for table in ("comments", "activity"):
                result[table] = [
                    dict(r)
                    for r in db.execute(
                        f"""SELECT x.*,u.name AS author FROM {table} x
                    JOIN users u ON x.user_id=u.id WHERE issue_id=? ORDER BY x.created_at""",
                        (issue_id,),
                    )
                ]
            result["attachments"] = [
                dict(r)
                for r in db.execute(
                    "SELECT * FROM attachments WHERE issue_id=? ORDER BY created_at", (issue_id,)
                )
            ]
            return result

    @app.put("/api/issues/{issue_id}")
    def update_issue(issue_id: str, payload: IssueUpdate, actor=Depends(session)):
        with connect(database) as db:
            previous = require_issue(db, issue_id, actor["workspace_id"])
            if previous["project_id"] != payload.project_id:
                raise HTTPException(422, "Moving issues between projects is not supported yet")
            validate_issue(db, payload, actor["workspace_id"])
            if previous["version"] != payload.version:
                raise HTTPException(
                    409, "This issue changed. Reopen it to load the latest version before saving."
                )
            try:
                payload.status = workflow.next_status(previous["status"], payload.status, payload.steps)
            except ValueError as error:
                raise HTTPException(422, str(error)) from error
            values = payload.model_dump(exclude={"version", "project_id"})
            changed = [key for key, value in values.items() if previous[key] != value]
            if not changed:
                return previous
            values["labels"] = json.dumps(values["labels"])
            values.update(version=payload.version + 1, updated_at=now())
            db.execute(
                f"UPDATE issues SET {','.join(k + '=?' for k in values)} WHERE id=?",
                (*values.values(), issue_id),
            )
            detail = "; ".join(
                f"{k}: {previous[k]} → {getattr(payload, k)}"
                if k in ("status", "priority", "severity", "type")
                else f"Updated {k.replace('_', ' ')}"
                for k in changed
            )
            audit(db, issue_id, actor["user_id"], "updated", detail)
            if "status" in changed:
                stats.record(db, issue_id, previous["status"], payload.status, values["updated_at"])
            return require_issue(db, issue_id, actor["workspace_id"])

    @app.post("/api/issues/{issue_id}/comments", status_code=201)
    def comment(issue_id: str, payload: CommentInput, actor=Depends(session)):
        with connect(database) as db:
            require_issue(db, issue_id, actor["workspace_id"])
            comment_id = uid()
            db.execute(
                "INSERT INTO comments VALUES(?,?,?,?,?)",
                (comment_id, issue_id, actor["user_id"], payload.body, now()),
            )
            return {"id": comment_id}

    @app.post("/api/issues/{issue_id}/attachments", status_code=201)
    async def attach(issue_id: str, file: UploadFile, actor=Depends(session)):
        with connect(database) as db:
            require_issue(db, issue_id, actor["workspace_id"])
        allowed = {"image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain"}
        if file.content_type not in allowed:
            raise HTTPException(422, "Use PNG, JPEG, WebP, PDF or plain text files")
        content = await file.read(10 * 1024 * 1024 + 1)
        if len(content) > 10 * 1024 * 1024:
            raise HTTPException(413, "Each attachment must be 10 MB or smaller")
        attachment_id = uid()
        filename = (file.filename or "attachment").replace("\\", "/").rsplit("/", 1)[-1][:200]
        target = uploads / attachment_id
        target.write_bytes(content)
        try:
            with connect(database) as db:
                require_issue(db, issue_id, actor["workspace_id"])
                db.execute(
                    "INSERT INTO attachments VALUES(?,?,?,?,?,?)",
                    (attachment_id, issue_id, filename, file.content_type, len(content), now()),
                )
                audit(db, issue_id, actor["user_id"], "attached", f"Attached {filename}")
        except Exception:
            target.unlink(missing_ok=True)
            raise
        return {"id": attachment_id, "filename": filename}

    @app.get("/api/attachments/{attachment_id}")
    def attachment(attachment_id: str, actor=Depends(session)):
        with connect(database) as db:
            row = db.execute("SELECT * FROM attachments WHERE id=?", (attachment_id,)).fetchone()
            if row is None:
                raise HTTPException(404, "Attachment not found")
            require_issue(db, row["issue_id"], actor["workspace_id"])
        target = uploads / attachment_id
        if not target.is_file():
            raise HTTPException(404, "Attachment file is missing; restore it from backup")
        return FileResponse(target, media_type="application/octet-stream", filename=row["filename"])

    @app.get("/api/export")
    def export(actor=Depends(session)):
        with connect(database) as db:
            project_rows = [
                dict(r)
                for r in db.execute("SELECT * FROM projects WHERE workspace_id=?", (actor["workspace_id"],))
            ]
            issue_rows, milestone_rows = [], []
            for project in project_rows:
                milestone_rows.extend(
                    dict(r)
                    for r in db.execute("SELECT * FROM milestones WHERE project_id=?", (project["id"],))
                )
                for row in db.execute("SELECT id FROM issues WHERE project_id=?", (project["id"],)):
                    item = require_issue(db, row["id"], actor["workspace_id"])
                    item["comments"] = [
                        dict(r) for r in db.execute("SELECT * FROM comments WHERE issue_id=?", (row["id"],))
                    ]
                    item["activity"] = [
                        dict(r) for r in db.execute("SELECT * FROM activity WHERE issue_id=?", (row["id"],))
                    ]
                    item["attachments"] = [
                        dict(r)
                        for r in db.execute("SELECT * FROM attachments WHERE issue_id=?", (row["id"],))
                    ]
                    issue_rows.append(item)
        content = {
            "schema_version": 1,
            "exported_at": now(),
            "projects": project_rows,
            "milestones": milestone_rows,
            "issues": issue_rows,
            "note": "Attachment metadata only. Use the backup command for files and a restorable database.",
        }
        return Response(
            json.dumps(content, indent=2),
            media_type="application/json",
            headers={"Content-Disposition": 'attachment; filename="issuedesk-export.json"'},
        )

    @app.get("/api/stats")
    def get_stats(
        project_id: str | None = None, days: int | None = Query(None, ge=1, le=3650), actor=Depends(session)
    ):
        with connect(database) as db:
            if project_id:
                require_project(db, project_id, actor["workspace_id"])
            return stats.compute(db, actor["workspace_id"], project_id, days)

    @app.get("/api/stats/issues.csv")
    def stats_csv(
        project_id: str | None = None, days: int | None = Query(None, ge=1, le=3650), actor=Depends(session)
    ):
        with connect(database) as db:
            if project_id:
                require_project(db, project_id, actor["workspace_id"])
            rows = stats.compute(db, actor["workspace_id"], project_id, days)["issues"]
        buffer = io.StringIO()
        writer = csv.DictWriter(buffer, fieldnames=list(rows[0]) if rows else ["key"])
        writer.writeheader()
        for row in rows:
            writer.writerow(
                {k: ("'" + v if isinstance(v, str) and v[:1] in "=+-@" else v) for k, v in row.items()}
            )
        return Response(
            buffer.getvalue(),
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="issuedesk-delivery-stats.csv"'},
        )

    frontend = Path(__file__).resolve().parents[2] / "frontend" / "dist"
    if frontend.exists():
        app.mount("/", StaticFiles(directory=frontend, html=True), name="frontend")
    return app


app = create_app()
