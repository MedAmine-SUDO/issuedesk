<div align="center">

# ◈ IssueDesk

### Your projects. A clearer backlog. Fixes you can verify.

A local-first workspace for bugs, features and maintenance across all your projects:<br/>
capture a report, plan it in the backlog, follow it on the board, verify before closing.

<br/>

[![CI](https://img.shields.io/github/actions/workflow/status/MedAmine-SUDO/issuedesk/ci.yml?branch=main&style=for-the-badge&label=ci)](https://github.com/MedAmine-SUDO/issuedesk/actions/workflows/ci.yml)
&nbsp;
![License](https://img.shields.io/badge/license-MIT-111827?style=for-the-badge)

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-API-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-UI-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-local-003B57?logo=sqlite&logoColor=white)

<br/>

<img src="docs/evidence/overview.png" alt="IssueDesk desktop workspace" width="100%" />

</div>

**Status: v0.1 local release.** Collaboration, shared workspaces and AI features are planned. The product name is provisional.

## 🚀 Run locally

Prerequisites: Python 3.12+, [uv](https://docs.astral.sh/uv/), Node.js 22.12+ and npm.

```bash
uv sync --locked
npm ci --prefix frontend
npm run build --prefix frontend
uv run uvicorn issuedesk.app:app --app-dir backend --host 127.0.0.1 --port 8000
```

Open **http://127.0.0.1:8000** and create your owner account. Use a password of at least 12 characters. The first account creates the only workspace; setup closes afterwards. The IssueDesk project starts with 14 genuine follow-up tasks, not sample customer reports.

After setup, `make run` builds and starts the local application. `make check` runs the release checks.

For frontend development, start the API as above and run `npm run dev --prefix frontend` in a second terminal. Open http://127.0.0.1:5173. Vite proxies `/api` to the backend.

## ✨ Available now

- Projects with stable issue prefixes, settings, archive and restore.
- Structured reports: type, severity, priority, labels, environment, reproduction, expected and actual results.
- Inbox, backlog, planned work, search/filtering, list and board views.
- Editable issues with conflict detection and an activity history.
- Verification evidence required for “done”; reopening supported.
- Comments and authenticated evidence downloads (PNG, JPEG, WebP, PDF, text; 10 MB each).
- Milestone creation, assignment and verified-completion counts.
- Owner authentication, JSON export, full backup and password-reset commands.

## 🧭 Project guide

Start with [product scope](docs/PRODUCT.md), [roadmap](docs/ROADMAP.md), and [architecture](docs/ARCHITECTURE.md). The [backlog guide](docs/BACKLOG.md) explains how the platform manages its own work. [Development](CONTRIBUTING.md), [testing](docs/TESTING.md), [operations](docs/OPERATIONS.md), [security](SECURITY.md) and [current status](docs/STATUS.md) cover implementation and release readiness.

Interactive API docs: http://127.0.0.1:8000/docs. Export: the download button at the top right. JSON export contains attachment metadata; use a full backup for the actual files.

<details><summary>Checks and backup commands</summary>

```bash
uv run pytest
npm test --prefix frontend
npm run build --prefix frontend
uv run python scripts/backup.py
```

Backups include password hashes and private project data. Store them privately. Restore instructions are in the operations guide.

</details>

## 📍 Next releases

- [ ] Owner validation with two real projects; restore drill.
- [ ] Saved views, relationships, templates and richer release planning.
- [ ] Invite-only collaborators and permission enforcement.
- [ ] Independent workspaces and hosted private beta.
- [ ] Reporting widget, scoped MCP, optional AI assistance.

## 📄 License

Released under the [MIT License](LICENSE).

---

<div align="center">

Made with ☕ by [**MedAmine-SUDO**](https://github.com/MedAmine-SUDO)

If IssueDesk keeps your backlog honest, consider giving it a ⭐

</div>
