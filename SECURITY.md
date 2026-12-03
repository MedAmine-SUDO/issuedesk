# Security model and reporting

## Intended deployment

v0.1 is a single-owner local application bound to 127.0.0.1. Do not expose it on a public interface or tunnel before completing the hosted-beta roadmap gate. There is no public signup, email service, OAuth or invitation endpoint.

## Controls implemented

Passwords are derived with scrypt using a random salt. Passwords are not logged. Sessions use cryptographically random tokens; only their hashes are stored. Cookies are HttpOnly and SameSite=Strict with seven-day expiry. Logout and account reset revoke sessions. Secure cookies can be enabled for HTTPS hosting via `ISSUEDESK_SECURE_COOKIES=1`.

Authenticated writes require a session-specific CSRF header. Browser origins are checked against `ISSUEDESK_ORIGINS`. Same-origin defaults cover the documented ports. Resource queries are scoped through the session's workspace membership, including comments, attachments and exports. Request values are validated and SQL uses parameters. Browser content is rendered as text, not user-supplied HTML. Downloads are forced attachments with nosniff.

Login throttling allows ten attempts per client address per fifteen minutes. This limiter is process-local and resets on restart; it is not a distributed abuse defense.

## Known limits and future gates

The database and uploads are not encrypted at rest. Protect the operating-system account and disk. Backups contain private reports and password hashes. Upload MIME declarations are validated but signatures and malware are not inspected. Total storage quotas, upload lifecycle cleanup, session management UI and account recovery through verified email are planned. No security certification or independent audit has occurred.

Owner-only v0.1 has no role-based permission enforcement beyond membership scope. Before collaborators: define and test every role operation. Before public exposure: HTTPS, secure-cookie enforcement, trusted host/proxy settings, robust identity recovery, distributed rate limiting, quotas, file signature checks, dependency audit, restore evidence and external threat review. Hosting is a separate decision.

## Report a problem

Keep sensitive findings private. For local development, record a private issue with the affected version, minimal reproduction, impact and proposed mitigation. Do not attach real credentials or third-party personal data. A public vulnerability-disclosure address will be chosen only if the project is published.
