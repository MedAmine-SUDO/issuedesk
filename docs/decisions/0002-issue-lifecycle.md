# ADR 0002: One issue model, several work views

Accepted for v0.1, 3 December 2026. User agreed to keep the backlog inside the product and use the product to manage its own development.

## Decision

Represent bugs, features, improvements and maintenance as issues. Inbox, backlog, planned, list and board are views of the same records. Keep priority independent of severity. Require verification evidence before status done; allow reopening without destroying history. Use a revision number to prevent stale updates.

## Consequences

There is no duplicate backlog to synchronize. A report can evolve from triage to delivery with the same stable key. Closure records evidence but does not prove the evidence is correct; the owner remains responsible for verification. Status changes are flexible in v0.1; dependency enforcement and approvals require later design.

The JSON bootstrap creates the platform's initial follow-up work once. After setup, the in-app records are canonical for operational status. The source roadmap defines release gates; it is not updated automatically from the live database.
