# Current status

Updated 3 December 2026. Local development only. Name provisional. No remote repository, hosting or external integrations configured.

## Implemented

Owner setup/sign-in/logout; workspace-scoped persistent projects and issues; archive/restore; structured reports; list/backlog/inbox/planned and board views; local search/filtering; issue revisions and activity; comments; evidence uploads/downloads; verification-required completion; milestone creation/assignment/progress; JSON export; backup and local password recovery; seeded platform backlog.

## Verification

- Backend: 24 tests passed on Python 3.14.7, including isolated backup/restore with uploaded evidence, authorization boundaries and concurrent issue numbering.
- Frontend: 4 search/filter/payload tests passed using Node's built-in test runner. TypeScript and the production build passed.
- Ruff source checks and formatting passed. CI configuration is committed locally; no remote CI run is claimed.
- Local Chrome acceptance: owner setup, bootstrap backlog, project/issue capture, status updates, comments, unsaved-edit protection, milestone creation/assignment/progress, attachment upload, closure guard, verified completion, history, board, search, 390px mobile layout/capture, logout/login passed with no browser exceptions. Test data is separate from the owner's installation.
- The integrated browser runtime failed to initialize, so the installed headless Chrome was used through a local DevTools connection. No screen-recording tool was available. Selected screenshots are retained in `docs/evidence/`; the full final set is in `/tmp/issuedesk-qa-final/`.
- Dependency audit initially flagged the Vitest dependency subtree. It was removed in favor of Node's built-in runner. The resulting installation and cached/offline npm audit reported zero advisories; a fresh live advisory refresh was unavailable because the registry became unreachable. This is not a security audit.
- A Starlette/httpx deprecation warning remains in backend tests; all tests pass. Migration to its newer test transport is follow-up maintenance.

Owner validation on two real projects and an owner-operated recovery drill remain pending. Collaboration and hosting are planned releases.

## Remaining scope and limits

Single owner only. SQLite/local file storage. Latest 2,000 active-project issues loaded by the UI; search operates over that set. Board status changes happen in issue details. Milestones can be created and assigned; edit/delete and exact milestone issue filtering are pending. No issue deletion, attachments deletion, import, autosaved drafts, notifications, memberships UI, public registration, widget, repository sync, MCP or AI.

Do not expose publicly before R3 gates. Dependency audit results and test counts must be stated from actual tool outputs.

## Next

Engineering validation is complete for this local release. Let the owner test daily use. Work the seeded IssueDesk issues in order; update live statuses there.
