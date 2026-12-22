# Database schema notes

MongoDB collections used by the application include `users`, `relationships`, `assistance_approvals`, `approval_events`, `help_requests`, `sos`, `notifications`, `agent_sessions`, `agent_confirmations`, `rate_limits`, and `sequences`. Demo import also uses `contacts`, `interactions`, `feedback`, and `metadata`.

Relationships store a normalized pair (`userA`, `userB`), relationship type, lifecycle status, per-end visibility flags, timestamps, and decision history. Assistance approval records bind one senior/helper pair and track senior approval, whether family approval is currently required, current status, and history. Help requests reference numeric account IDs, lifecycle state, optional helper, and bounded history. SOS records use an atomic open-to-assigned transition and retain status history. Notifications are per recipient. Expiring security/agent records have TTL indexes.

Indexes are initialized in `src/lib/mongodb.ts`: unique account/email/pair/incident keys, role/location, relationship endpoints/status, help-request ownership/status/date, notification recipient/date, and TTL expiry. GeoJSON location has a sparse `2dsphere` index.

CSV/demo schemas are described in `intelligence-service/README.md` and validated in `grownet_intelligence/data.py`. The demo data and live account data are not interchangeable. Production migration/versioning, retention, backup, and deletion policies still require operational ownership.
