# Backlog ownership

The backlog lives inside IssueDesk. It uses the same issue records as reports, tasks and board cards. Documentation defines release gates and architecture; it does not duplicate each issue's live state.

## Bootstrap

First-run setup creates an IssueDesk project with the 14 tasks in `backend/issuedesk/backlog.json`. These describe real remaining work. The bootstrap is versioned for reproducible setup and is not re-imported on restart. Once configured, update the in-app records; editing the JSON will not update existing installations.

## Triage

Inbox means unreviewed. Backlog means accepted for possible future work. Planned means selected next. In progress means active implementation. Verification means implementation awaits recorded testing. Done means the test checklist passed; Cancelled preserves declined/superseded work. Prioritize urgent failures, data integrity and recovery ahead of feature expansion.

Each accepted item needs a problem, expected outcome and acceptance criteria. Keep unsupported commercial assumptions separate from owner needs. Group release work using milestones; do not invent due dates.

## Initial ordering

DESK-1: owner validation on two real projects. DESK-6: owner recovery drill. DESK-7: pagination before exceeding the v0.1 display ceiling. Workflow improvements follow measured friction. DESK-8/9 define collaboration and separate workspace work; DESK-14 gates hosting. MCP, reporting widget and optional AI are later candidates.

The exact seeded titles and acceptance criteria live in the JSON and in the application after setup. Implementation complete in v0.1 is documented in CHANGELOG.md rather than seeded as fictitious historical activity.
