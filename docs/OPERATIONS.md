# Local operations and recovery

## Run and stop

From the repository root, build the frontend and start FastAPI with the README command. It binds only to loopback. Ctrl+C stops it. Data persists at `.data/issuedesk.sqlite3` and `.data/uploads/`. Set an absolute `ISSUEDESK_DATA_DIR` to change this. `GET /api/health` reports process status, not an end-to-end database/storage check.

`ISSUEDESK_ORIGINS` is a comma-separated browser origin allowlist. The default covers localhost and 127.0.0.1 on ports 8000 and 5173. `ISSUEDESK_SECURE_COOKIES=1` enables HTTPS-only cookies for a future secured deployment; do not enable it on local HTTP.

## Backup

Stop the application first so the database and upload set are consistent, then run:

```bash
uv run python scripts/backup.py
```

This uses SQLite's backup API, copies uploads into a zip archive and writes a SHA-256 sidecar in `backups/`. Use `--data-dir /absolute/path` for another installation. Store the archive and checksum privately, ideally on another device. Retention automation is planned; inspect storage and keep multiple known-good generations.

JSON export is useful for portability, but does not include file bytes and is not a full restore archive. The export contains no password hashes or session secrets.

## Restore

1. Stop the app. Keep the existing data directory as a rollback copy; never overwrite the only copy.
2. Verify the archive against its `.sha256` sidecar with `sha256sum -c <archive>.sha256` from the backup directory.
3. Extract a trusted IssueDesk backup into a new, empty directory. It contains `issuedesk.sqlite3`, `uploads/`, and `backup.json`.
4. Run `ISSUEDESK_DATA_DIR=/absolute/restored-directory uv run uvicorn issuedesk.app:app --app-dir backend --host 127.0.0.1 --port 8000`.
5. Sign in, inspect counts and history, download an attachment, and create/edit/verify a test issue. Record the drill in the in-app operations issue.
6. Keep the old directory until the restored installation is accepted. Never restore an untrusted archive.

Backups revoke restored sessions; users sign in again. A database integrity check is performed during backup. Automated recovery tests use isolated temporary data and do not replace an owner-run drill.

## Forgotten password

Stop the application and run `uv run python scripts/reset_password.py`. It prompts for the owner's email and a new password without echoing it. Use `--data-dir` for another installation. The command updates the hash and revokes all sessions. It requires local filesystem access; no password is passed in shell arguments.

## Troubleshooting

Port in use: stop the earlier process or choose another documented origin/port. Empty setup screen unexpectedly: confirm the server working directory and `ISSUEDESK_DATA_DIR`. A 409 while saving means another edit changed the issue; copy your intended edits, close/reopen, then reconcile. Missing attachment means the file must be recovered from backup. An archived project is restored through Projects.

## Upgrades

Back up before upgrades. Install from lockfiles, run tests, build assets and start the server. Schema v1 is initialization only; future schema changes must ship explicit migration/rollback instructions. A previous code version must not be run against an incompatible new schema. No automatic update service or hosted deployment exists.
