# Product specification

Decision date: 3 December 2026. Owner: MedAmine-SUDO. Working name: IssueDesk.

## Purpose and users

The owner wants one platform to report bugs and work across their own projects. Later, collaborators may join those projects; independent users may create their own projects and workspaces. Personal usefulness is the first success criterion. Public demand, monetization and company adoption are unvalidated.

## Core loop

Capture → triage → backlog → plan → implement → verify → done. Cancelled work remains searchable. A reopened issue retains its history and verification notes; new evidence should explain the next closure.

Issue types are bug, feature, improvement and maintenance. Severity describes impact (critical, major, minor, cosmetic, none); priority describes ordering (urgent, high, medium, low, none). They are independent. Labels provide lightweight categorization.

Statuses are inbox, backlog, planned, in_progress, verification, done and cancelled. Moves follow a fixed flow (backend/issuedesk/workflow.py, shown in the app as "How tickets move"): inbox → backlog/planned/cancelled; backlog ↔ planned → in_progress → verification → done; done reopens to in_progress; cancelled restores to backlog. Done requires a test checklist where every check works; a failed check sends a verification ticket back to in_progress. The old verification-evidence field was removed from the UI (existing text is kept in the database). No unimplemented enforcement of dependency or release readiness should be implied.

## v0.1 user stories and acceptance

1. As the owner, I can establish an account once and sign in again. Setup is closed after the first account; passwords are hashed, session credentials are HttpOnly, and logout revokes the session.
2. I can create projects with unique prefixes, rename/update descriptions, archive and restore them. Archiving keeps records and removes their issues from active lists.
3. I can capture reports with title, description, type, severity, priority, labels and reproduction context. Required values and lengths are checked by the API; prefix-number keys stay stable.
4. I can browse across projects or one project and filter/search. Inbox, backlog and planned are views of the same issues. v0.1 loads the latest 2,000 active-project issues; pagination is a follow-up gate before larger use.
5. I can view a board and change status through issue details. Drag-and-drop is not part of v0.1.
6. I can edit an issue, see its revision, and add a comment. Concurrent stale saves fail with 409 rather than overwriting another edit.
7. I can attach evidence and download it after authentication. Per-file limit is 10 MB. Files are stored under opaque IDs and downloaded as attachments.
8. I can create a milestone and assign issues to it. Progress counts done issues. Editing/deleting milestones and filtering exact milestone issues are planned.
9. I can record verification, close or reopen an issue and inspect its activity. The API rejects completion without evidence.
10. I can export records and take a restorable full backup. JSON export excludes file contents and credentials; full backups include the database and uploads.

## Experience

Responsive desktop-first workspace with a readable issue list, board, keyboard creation shortcut (C), search shortcut (/), semantic form labels and native modal dialogs. No external analytics. Browser fonts use system fallbacks. First run seeds real platform follow-up work; it does not manufacture usage metrics or fictional reports.

## Later capabilities

Workflow depth: saved views, sorting, issue relationships, subtasks, templates, command palette, release checklists, reminders and richer milestone management.

Collaboration: invitations, assignments, mentions, watchers, notifications, project visibility and roles. Independent workspaces require membership switching and proven tenant isolation. Public signup, billing and pricing remain undecided.

Capture and integrations: embedded widget, screenshot annotation, optional browser extension, repository/PR links, import tools, project-scoped API/MCP tokens and webhook delivery.

Assistance: optional report drafting, missing-information prompts, source-backed duplicate suggestions, regression summaries and release verification assistance. Human approval, secret filtering, explicit data consent and bounded provider spend are prerequisites.

## Success and limits

First gate: use the product on two real projects, complete one verified-fix workflow in each, and prove restore from backup. Record observed friction in IssueDesk. No dates or revenue forecasts are promised. Income commitments elsewhere are unchanged.

Non-goals for v0.1: public SaaS, collaboration, payment handling, incident monitoring, session replay, native apps, autonomous code execution, automatic repository writes, and enterprise compliance claims.

Open product decisions: final name/branding, license, hosting, collaboration permissions, billing, external identity provider, supported integrations and acceptable AI data flow.
