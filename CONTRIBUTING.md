# Contributing

Use the existing Next.js/TypeScript app for product work and keep Python intelligence work isolated under `intelligence-service`. Avoid adding dependencies without a clear need. Do not place secrets or real personal data in fixtures, logs, or reports.

Before submitting changes, run the relevant checks in `TESTING.md`. For authorization changes, add role and ownership cases. For data changes, update `DATABASE_SCHEMA.md`, seed validation, and migration notes. Keep SOS independent of assistant behavior and do not use demo ML outputs for real-world decisions.
