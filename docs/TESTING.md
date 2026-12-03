# Validation strategy

## Automated checks

Backend tests create isolated temporary databases and call the ASGI application. Coverage focuses on single-use setup, login/logout, session expiry/revocation, CSRF/origin checks, workspace boundaries, project prefixes/numbering, issue validation, verification guard, stale edits, milestone ownership, archive/restore, comments, uploads, export and backup/recovery.

Frontend tests cover the shared search/filter logic and editable API payload. TypeScript and the production build verify UI/API integration types. Browser QA exercises real form submission and navigation; it is recorded separately in STATUS.md. Tests must not touch `.data/` or the owner's projects.

## Manual acceptance workflow

Use a disposable `ISSUEDESK_DATA_DIR`. Create an account and confirm seeded work is clearly planned. Create a second project, a milestone and a bug with reproduction details. Search by key/title/label, inspect backlog and board, change priority and status, attach/download evidence, and add a comment. Confirm closing without evidence fails; supply verification and close; reopen. Archive/restore a project. Export records. Log out/in. Check narrow-screen layout and keyboard focus/Escape behavior.

Run two browser sessions or two API edits to confirm stale version rejection. Confirm unsaved issue edits are protected when closing or adding evidence. Restart the server and verify persistence. Back up and restore to a clean directory and verify files and history.

## Release definition of done

Acceptance criteria met; relevant automated checks pass; desktop/mobile UI checked where available; no unresolved high-severity authorization/data-integrity defect; known limits and status recorded; backup/restore and migration notes match the release. Tests are evidence for specific behaviors, not a claim of production readiness.

## Commands

```bash
uv run pytest
npm test --prefix frontend
npm run build --prefix frontend
```

CI mirrors these checks and source formatting. Later releases add browser automation, PostgreSQL migration tests, role matrices, notification idempotency and integration contract tests when those capabilities exist.

## Repeat the local browser acceptance run

`scripts/browser_smoke.mjs` uses Node's built-in WebSocket client and the installed Chrome DevTools interface, with no extra test-runner dependency. Run only against a new disposable data directory; its account and reports are explicit QA fixtures. It refuses to proceed past first-run setup if the database is already configured.

Start a separate server on port 8001 with a new temporary `ISSUEDESK_DATA_DIR` and `ISSUEDESK_ORIGINS=http://127.0.0.1:8001`. Build assets first. Start an isolated headless Chrome with a temporary `--user-data-dir` and `--remote-debugging-port=9223` bound to loopback. Never use your everyday browser profile or expose the debugging port. Then run `node scripts/browser_smoke.mjs`. It validates 17 workflow areas, saves screenshots to `/tmp/issuedesk-qa-final/`, and reports browser exceptions. Stop both processes afterwards. If rerunning, choose a fresh QA database directory; the harness does not delete existing data.

Selected desktop/mobile evidence from the final successful run is retained in `docs/evidence/`. The app's actual owner installation is not configured by this harness.
