# ADR 0001: Local foundation and ownership model

Accepted for v0.1, 3 December 2026. User explicitly chose local first, hosting after the core works.

## Decision

Use FastAPI/Pydantic with SQLite and a React/TypeScript frontend. Keep a same-origin production build, one owner account, and a workspace/membership schema. Use the Python standard library for database access, password derivation and backup. Lock Python and JavaScript dependencies.

## Reasons and consequences

This fits the owner's Python experience and keeps the local application easy to run and back up. A backend makes authorization, durable history and future integrations concrete. SQLite is sufficient for an initial single-owner installation and requires no database service. SQL statements remain parameterized. Its serialized writes and local filesystem are unsuitable assumptions for a larger hosted deployment; PostgreSQL/object storage need migrations and verification later.

The membership schema anticipates tenant ownership. It does not provide collaboration by itself. Role enforcement and workspace switching are release gates, not claims of current functionality.

## Alternatives

A browser-only prototype would make recovery and secure collaboration harder to evolve. A separate PostgreSQL service adds setup cost before the first local workflow is validated. A full external identity service would introduce a connected account before hosting is chosen. Revisit these decisions at R2/R3.
