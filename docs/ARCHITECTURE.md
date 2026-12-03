# Architecture

## Runtime

React/TypeScript presents the workspace. FastAPI exposes JSON endpoints and authenticated file downloads. In the built local release, FastAPI serves the compiled frontend on the same origin. Development uses Vite with an `/api` proxy. SQLite stores domain data; local disk stores evidence files. This is one deployment and one owner account.

```mermaid
flowchart LR
    B[Browser] --> A[FastAPI: session and CSRF checks]
    A --> D[(SQLite: issues and history)]
    A --> U[Local attachment storage]
    A --> W[Built React assets]
    K[Backup command] --> D
    K --> U
```

## Data ownership

User → membership → workspace → project → issue. Issues also reference a milestone in the same project. Comments, activity and attachments belong to issues. Sessions carry a validated membership/workspace; clients cannot choose workspace authority. Every resource lookup checks ownership through its project. Future role enforcement is not implemented because v0.1 has only an owner.

Stable issue keys combine immutable project prefix with a monotonically allocated project number. UUIDs identify resources. Cancel and archive preserve history; deletion is intentionally absent in the first release.

## Transactions and conflicts

Each database operation uses a short connection with foreign keys and a transaction. SQLite WAL allows concurrent readers; BEGIN IMMEDIATE serializes writes and issue-number allocation. The small local scope tolerates this; high-write concurrency is a PostgreSQL migration trigger. An update requires the last observed issue version; mismatch returns 409. Issue mutation and audit entry commit together.

File uploads use opaque IDs. The application validates declared content type and size, writes bytes, inserts metadata and removes the file if metadata insertion fails. A crash between filesystem write and commit can leave an orphan file; cleanup/retention is planned. Downloads are forced attachments with nosniff. File signatures and malware scanning remain hosted-beta work.

## API surface

- `/api/auth/status`, `/setup`, `/login`, `/me`, `/logout`: first-run setup and sessions.
- `/api/projects`: list/create; `/api/projects/{id}`: update/archive/restore.
- `/api/projects/{id}/milestones`: list/create.
- `/api/issues`: list/create; `/api/issues/{id}`: detail/update.
- `/api/issues/{id}/comments` and `/attachments`: append evidence.
- `/api/attachments/{id}`: authenticated download.
- `/api/export`: workspace JSON records; `/api/health`: process health.

FastAPI generates OpenAPI at `/openapi.json` and interactive docs at `/docs`. Request models are the contract source. Updates use PUT with the full editable state and version. No API keys, public submission endpoint or external integrations exist yet.

## Security boundary

scrypt password hashes, random server-side sessions stored as hashes, HttpOnly SameSite=Strict cookies, CSRF header for authenticated writes, and an origin allowlist. Sessions expire after seven days. Login attempts are throttled in process. Local origin/port defaults are explicit. See SECURITY.md for remaining limits and hosting gates.

## Structure

`backend/issuedesk/`: API composition, request models, database boundary, security helpers, schema and bootstrap backlog. `frontend/src/`: typed API client, feature components under `components/`, styling and filter tests. `backend/tests/`: isolated API/integrity/recovery tests. `scripts/`: backup and account recovery. `docs/`: accepted scope, roadmap, decisions, validation and runbooks.

## Growth path

Extract domain services when collaboration makes the API composition cumbersome. Introduce numbered forward migrations before changing schema v1. Move to PostgreSQL with a tested data migration, then object storage and deployment configuration. Do not claim database portability without migration tests. Separate worker processes only when real asynchronous work arrives (notifications, imports, provider calls).
