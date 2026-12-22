# Testing

## Automated local checks

```powershell
npm test
npx tsc --noEmit
npm run lint
npm run build
python -m pytest intelligence-service/tests
python -m grownet_intelligence.cli
```

Node tests cover validation, password hashing, relationship intersection, eligibility rules, location input, assistance state transitions, and retrieval. Python tests cover synthetic dataset integrity, feature generation, recommendation diagnostics, graph summaries, and anomaly review output.

These tests do not exercise a live MongoDB, SMTP, Google Maps, or LLM provider. They do not establish production readiness or validate real-world recommendation performance.
