# API overview

All paths below are same-origin Next.js route handlers. Protected routes require a valid GROWNet session cookie. Mutating routes validate input and same-origin requests.

| Route | Methods | Purpose |
| --- | --- | --- |
| `/api/auth/register` | POST | Create a pending account and send verification |
| `/api/auth/login`, `/logout`, `/me` | POST, POST, GET | Session lifecycle |
| `/api/auth/verify-email`, `/resend-verification` | POST | Email verification |
| `/api/auth/forgot-password`, `/reset-password` | POST | Password recovery |
| `/api/relationships` | GET, POST, PATCH | Relationship request, decision, visibility, block/revoke |
| `/api/mutual-connections?userId=...` | GET | Permission-filtered mutual connection summary |
| `/api/approvals` | GET, POST, PATCH | Assistance approval request and decision |
| `/api/location` | GET, PUT | Sharing status and consented location update |
| `/api/nearby-volunteers` | GET | Eligible nearby volunteer search |
| `/api/routes/eta` | POST | Server-side route ETA request |
| `/api/places/nearby` | POST | Google Places nearby search for a consented one-time location |
| `/api/help-requests` | GET, POST | List visible or create assistance request |
| `/api/help-requests/:id` | PATCH, POST | Update lifecycle; a senior can POST one rating after completion |
| `/api/notifications` | GET, PATCH | List and mark a notification read |
| `/api/sos` | GET, POST | List visible incidents and create SOS |
| `/api/sos/:id` | PATCH | Claim or resolve an incident |
| `/api/assistant` | POST | Retrieval-grounded, permission-aware assistant turn |
| `/api/assistant/confirm` | POST | Confirm a pending help-request action |
| `/api/dashboard` | GET | Authenticated dashboard aggregate |
| `/api/health` | GET | Minimal process and configured data-store readiness check |
| `/api/admin/analytics` | GET | Administrator-only member, help-request, demand, and SOS aggregates |

Responses use JSON. Validation errors return 400, unauthenticated calls 401, rejected permissions 403, and rate-limited requests 429. Request schemas and exact response shapes are defined in the corresponding route and domain modules. This is a route inventory, not generated OpenAPI; an OpenAPI contract remains future work.
