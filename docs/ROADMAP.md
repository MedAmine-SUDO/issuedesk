# Delivery roadmap

3 December 2026. Sequence is proposed implementation order; no calendar deadlines are committed.

## R0 — Local foundation (v0.1)

Implemented: persistent owner workspace, authentication, projects, structured issues, filters/views, board, activity/comments, attachments, verification guard, milestone creation/assignment, export, backup and recovery tooling. Engineering deliverables include locked dependencies, CI, tests, API documentation, decisions, security model and runbooks.

Exit gate: automated checks pass; browser workflow is exercised; limitations documented. Owner validation and owner-operated restore drill remain separate from engineering tests.

## R1 — Daily-use quality

Gate: owner has used two real projects and recorded friction. Priorities: saved views/sorting, relationships and duplicate handling, templates, command palette, unsaved draft recovery, richer milestones/releases, attachment removal and retention, import/export round trip, pagination and server-side search. Add screenshot annotation if owner use shows it is useful.

Exit: recover from backup on a clean installation; no unresolved data-loss/auth bugs; counts/search correct beyond initial capacity. Revisit workflow before adding more configuration.

## R2 — Invite-only collaboration

Add invites, roles, project membership/visibility, assignment, mentions, watchers and notification preferences. Role matrix is designed and tested before UI permissions. Invitations expire and are single-use; revoked members lose access. Viewer/commenter semantics and ownership transfer need explicit product decisions.

Exit: authorization tests cover every endpoint and attachment, multiple users finish a shared workflow, and account recovery is suitable for those users. Registration stays closed.

## R3 — Independent workspaces and private hosting

Add workspace creation/switching, tenant-scoped quotas, PostgreSQL migration, durable object storage, HTTPS, hosted identity/recovery, migrations/rollback, logs/metrics, backup retention/restore drills and deployment smoke tests. Choose hosting with measured requirements/cost; no provider has been selected.

Exit: cross-workspace abuse tests pass, backup restoration is proven, access revocation works, support boundaries are clear. Invite a small beta before deciding public registration or billing.

## R4 — Capture and developer integrations

Project reporting widget, submission-only tokens, consent/rate limits, repository and PR links, scoped API/MCP access, revocation, webhook retry/idempotency. A browser extension and session replay require separate evidence and privacy review. The widget must never expose owner credentials.

Exit: reports reach the correct project; token scopes and origin rules hold; assistant actions leave attributed audit records. No automatic merges or verified closure.

## R5 — Optional assistance and product expansion

AI report cleanup, missing-detail prompts, duplicate suggestions and regression/release summaries. User selects providers and approves data flow. Add evaluation fixtures, source references, cost limits and user approval. Measure usefulness before keeping features. Billing, self-hosted distribution and enterprise requirements are separate decisions after actual demand.

## Change process

New ideas enter Inbox. Triage them against the current release gate and record acceptance criteria. Keep one active release target; capacity and learning determine estimates. A roadmap stage is complete only when its gate has evidence. No plans are presented as shipped features.
