# Development guide

## Start

Run the README setup from the repository root. Use two terminals during development: FastAPI on 127.0.0.1:8000 and Vite on 127.0.0.1:5173. Keep the backend running from the root so `.data/` has a predictable location. Set `ISSUEDESK_DATA_DIR` to an absolute path when needed.

## Work cycle

Capture an issue with a concrete outcome and acceptance criteria. Select it into planned work. Use a short branch named `feat/<issue-key>-<summary>` or `fix/<issue-key>-<summary>`. Keep changes reviewable. Link the issue in the commit or PR and include evidence of relevant checks. Record test evidence before marking done.

Use concise commit messages that describe changed behavior. The initial repository is local; creating a remote or publishing code is a separate owner action.

## Checks

```bash
uv run pytest
npm test --prefix frontend
npm run build --prefix frontend
uv run ruff check backend scripts
uv run ruff format --check backend scripts
```

CI uses the same commands on supported Python versions. A dependency lock change requires a fresh install and audit review. Do not put uploaded evidence, private reports, backups or credentials into Git.

## Changes to storage and contracts

Schema version 1 initializes a new database. Before a schema change, add an ordered migration runner with a test restoring an old database and upgrading it. Do not edit the initial schema and assume existing installations migrate. Preserve issue keys and history. Update request models, frontend types, tests and OpenAPI-facing documentation together.

## Review checklist

Behavior and acceptance are clear; permissions hold server-side; inputs/errors are handled; data changes are transactional; relevant tests and production build pass; docs reflect the change; no secrets or personal context are included. UI changes need desktop and mobile verification. Use a separate test data directory for browser tests.
