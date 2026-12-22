# Security controls and remaining review

## Implemented controls

- Passwords use salted Node.js scrypt hashes; session cookies are signed, HTTP-only, and have a fixed expiry.
- Account and request payloads use Zod validation. State-changing endpoints check same-origin requests and apply database-backed rate limits.
- APIs derive the actor from the session and check role, ownership, current relationship, and assistance approval in server code.
- Volunteer acceptance uses an atomic conditional update from `open`, preventing two helpers from claiming the same request.
- Relationship visibility and location sharing require explicit stored state. The assistant can call only allowlisted tools, and consequential request creation requires a separate confirmation.
- `.env*` files are ignored. Provider credentials are server-side environment variables.

## Before production

- Deploy only behind HTTPS and set a strong unique `SESSION_SECRET`; rotate provider keys and restrict their scopes/origins.
- Configure secure cookie behavior and trusted proxy/IP handling for the actual host. Review same-origin and rate-limit behavior behind that proxy.
- Add account deactivation/recovery workflows, abuse reporting, security event retention policy, and an operational incident process.
- Review data minimization, retention, consent, access/deletion requests, backups, and jurisdictional obligations with the responsible privacy/security owners.
- Add cross-role API integration tests, dependency scanning, secret scanning, and an independent threat-model review.
- The application has no full production security audit. These notes describe code controls, not a compliance certification.
