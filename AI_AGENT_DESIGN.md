# AI assistant design

The assistant is a server-side tool-using workflow with local lexical retrieval over a small curated guide. Retrieved passages are included as context to the Responses API. Tool schemas are explicit; tool execution uses the authenticated session and domain authorization functions rather than model-supplied identity. The assistant stores short-lived account-scoped context with expiry and requests `store: false` from the provider.

Read tools expose the current user's permitted request and sharing state, and seniors can search eligible nearby volunteers. A help request is prepared as a short-lived confirmation and is created only after a separate authenticated confirmation call. SOS creation, approval changes, and unrestricted database access are unavailable to the model. The UI discloses provider processing.

The retrieval corpus is product guidance, not medical content. There is no measured tool-selection benchmark yet, and provider-backed tests require a configured API key. Prompt injection defenses rely on retrieval boundaries, strict tool schemas, permission checks, and confirmation; this does not eliminate model error.
