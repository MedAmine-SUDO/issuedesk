# Changelog

## Unreleased

Delivery stats: every status change is now recorded in `status_changes` (schema v2; older issues are backfilled from activity history at startup). New `/api/stats` and `/api/stats/issues.csv` endpoints and a Stats page: closed vs created, cycle/work/triage time (median + p90), time in each stage, verified-closure and evidence-file rates, reopen rate, open bug age, milestones on time, weekly throughput, per-project breakdown. All figures come from recorded data; nothing is estimated.

## 0.1.0 — 2026-12-03

Initial local development release: owner authentication, persistent workspace/projects, structured issues, inbox/backlog/planned views, board, search/filtering, comments/activity, evidence attachments, verification guard, milestone creation/assignment, export and recovery tooling. Added product/architecture/roadmap/security/operations documentation, bootstrap backlog and automated checks.

This is a local engineering release. Hosting, collaboration and public product launch are not included.
