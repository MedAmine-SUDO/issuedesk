# IssueDesk development instructions

Read README.md, docs/STATUS.md, docs/PRODUCT.md and relevant architecture decisions before changes. The user authorized a local-first product with later collaboration. Do not publish, invite users or connect external accounts as part of routine development.

## Engineering rules

- Workspace scope comes from the authenticated session. Never accept it as authority from request data.
- Authorize a resource before reads, changes, downloads and exports. Keep cross-workspace tests.
- Validate input in Pydantic. Use SQL parameters, transactions, and numbered schema migrations after version 1.
- Never mark an issue done without verification evidence. Maintain the audit history.
- Require the issue version on updates; a stale editor must get 409.
- Keep data, secrets, uploads and backups out of Git. Do not copy personal background into the repository.
- Local release binds to loopback. Hosting requires the roadmap's beta gate.
- Keep API contracts and docs aligned with the implementation. Planned features must be identified as planned.
- Add tests for changed domain rules and authorization, not superficial implementation details.
- Run backend tests, frontend tests and production build. Record exact remaining limitations in docs/STATUS.md.
- Use the in-app IssueDesk project as the operational backlog after setup. backend/issuedesk/backlog.json is a one-time bootstrap, not a synchronization source.

Commits: local identity MedAmine-SUDO, 64605912+MedAmine-SUDO@users.noreply.github.com. No co-author trailers. Do not change global Git settings.
