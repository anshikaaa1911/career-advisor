# Architecture

GROWNet is currently a Next.js modular monolith. App Router route handlers provide authenticated REST endpoints; MongoDB stores accounts, relationships, approvals, help requests, notifications, and SOS records. The dashboard and reusable React components provide the role-aware UI. The separate Python package is an offline batch analysis tool and is not called by live requests.

```mermaid
flowchart TD
  Browser --> Next[Next.js UI and route handlers]
  Next --> Auth[Session and authorization]
  Next --> Mongo[(MongoDB)]
  Next --> Mail[SMTP provider]
  Next --> Maps[Google Maps APIs]
  Next --> LLM[OpenAI Responses API]
  CSV[Demo CSV data] --> Batch[Python offline pipeline]
  Batch --> Reports[Diagnostic reports]
```

Authentication and domain validation stay on the server. The assistant can invoke only explicit server tools. Help-request acceptance uses a conditional MongoDB update. SOS and help-request flows remain independent from the LLM. Location queries depend on the user's stored sharing permission and approval state.

The repository does not currently contain a separate Express/Socket.IO server, a live Python HTTP service, or event-driven notification delivery. Polling is used by the dashboard. Those components should be added only with a concrete deployment requirement and integration tests.
