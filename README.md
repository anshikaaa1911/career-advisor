# GROWNET

GROWNET is a trust-based community support MVP for senior citizens. It connects
seniors, family members, volunteers, and service providers through role-based UI, mutual contact
verification, SOS alert simulation, and trust score displays.

## Folder Structure

```text
src/
  app/
    api/sos/route.ts       Basic backend route that simulates an SOS alert
    dashboard/page.tsx     Role, trust, verification, SOS, activity, and badges
    login/page.tsx         Login UI structure
    signup/page.tsx        Signup UI structure with role selection
    globals.css            Tailwind and global accessibility styles
    layout.tsx             Root layout and shared navigation
    page.tsx               Landing page
  components/
    ActivityList.tsx       Recent activity list
    AuthForm.tsx           Shared login/signup form
    Button.tsx             Reusable button/link component
    FeatureCard.tsx        Landing page feature card
    GamificationPanel.tsx  Volunteer points and badges
    Navbar.tsx             Shared top navigation
    SOSButton.tsx          Client-side SOS simulation
    StatusBadge.tsx        Trusted/Not Trusted/Pending badge
    TrustScoreBar.tsx      Accessible score meter
    VerificationPanel.tsx  Mutual contact verification UI
  lib/
    firebase.ts            Firebase configuration placeholder
    trustScoring.ts        Concept-level trust scoring function
  utils/
    mockData.ts            Demo data for the MVP
```

## Dataset and Local Database

The app uses five CSV tables, a generated local JSON database, and optional MongoDB:

```text
users.csv
contacts.csv
interaction.csv
feedback.csv
sos.csv
data/grownet-db.json
```

Regenerate the large demo dataset and local database with:

```bash
npm.cmd run db:seed
```

## MongoDB

Create `.env.local` from `.env.example`:

```bash
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DB_NAME=grownet
SESSION_SECRET=replace-with-at-least-32-random-characters
APP_ORIGIN=http://localhost:3000
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your-smtp-username
SMTP_PASSWORD=your-smtp-password
EMAIL_FROM=GROWNET <no-reply@example.com>
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=replace-with-browser-restricted-maps-key
GOOGLE_ROUTES_API_KEY=replace-with-server-only-routes-key
OPENAI_API_KEY=replace-with-server-only-openai-key
OPENAI_MODEL=gpt-6.3-astra
```

Then seed MongoDB from the generated JSON database:

```bash
npm.cmd run db:mongo:seed
```

Account registration, login, and authenticated APIs require MongoDB. The local
JSON fallback is retained for read-only demo data and is not an account store.

Generate a session secret (PowerShell):

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Paste the output into `.env.local` as `SESSION_SECRET`, and replace the SMTP
example values with credentials from your email provider. Registration requires
working SMTP delivery and an email verification before login. Verification links
expire after 30 minutes; password reset links expire after 20 minutes. Tokens
are stored only as SHA-256 hashes and are single-use. Accounts use salted Node.js
scrypt password hashes; sessions use signed, HTTP-only cookies that expire after
12 hours. Password reset invalidates existing sessions. The dashboard API derives
its user from the session.
The former `/api/users` demo identity picker is disabled.

The SOS endpoint currently persists a demo alert for an authenticated senior;
it does not contact emergency services or notify real responders.

When `MONGODB_URI` is configured, these APIs use MongoDB:

```text
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/me
POST /api/auth/verify-email
POST /api/auth/resend-verification
POST /api/auth/forgot-password
POST /api/auth/reset-password
GET  /api/relationships
POST /api/relationships
PATCH /api/relationships
GET  /api/mutual-connections?userId=<active-connection-id>
GET  /api/approvals
POST /api/approvals
PATCH /api/approvals
GET  /api/location
PUT  /api/location
GET  /api/nearby-volunteers?radiusMeters=15000
POST /api/routes/eta
GET  /api/help-requests
POST /api/help-requests
PATCH /api/help-requests/<object-id>
GET  /api/notifications
PATCH /api/notifications
GET  /api/sos
POST /api/sos
PATCH /api/sos/<incident-id>
POST /api/assistant
POST /api/assistant/confirm
GET  /api/dashboard
POST /api/sos
```

## Phase 2: trust relationships and approvals

Relationship requests match a verified email, store only account IDs in the
relationship graph, and remain pending until the recipient accepts. Either
person can revoke or block an active edge. Each member controls whether their
identity can appear in mutual-connection results. The shared count may be shown
for a directly connected pair; mutual people are returned only when both edges
grant visibility. Relationship and approval decisions keep timestamped history.

Assistance approval requests are tied to a helper and senior. Senior consent is
always required. A currently active family edge makes family consent required;
eligibility is rechecked against current family relationships instead of
trusting a stale approved status. Approvals can be rejected or revoked. These
trust signals are context and do not establish identity or guarantee safety.

MongoDB creates indexes for relationships, approval records, and audit history
when the application connects. The dashboard exposes connection and approval
controls for senior, family, and volunteer accounts.

## Phase 3: location and nearby volunteers

Browser geolocation is requested only after the user selects the share action.
MongoDB stores one GeoJSON point rounded to four decimal places and the account
IDs allowed to see it. Disabling sharing removes the point. A `2dsphere` index
supports bounded nearby searches. Seniors see only volunteers who are available,
currently eligible to help, and explicitly shared their location with that
senior.

The nearby list and distance search work without Google credentials. For map
tiles and markers, configure `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` with browser
referrer restrictions and only the Maps JavaScript API enabled. Driving time
estimates require `GOOGLE_ROUTES_API_KEY`, kept server-side and restricted to
the Routes API. Without those keys, the app does not invent map data or ETAs.

## Phase 4: assistance and incidents

Senior accounts can create assistance requests. Only directly connected users
with current assistance approval can accept; an atomic MongoDB state transition
allows one helper to claim an open request. Assigned helpers can start and
complete work, while seniors can cancel or close requests. Notifications are
stored per recipient and the dashboard polls for updates every 20 seconds.

SOS creates a persistent incident and notifies eligible connected family
members and volunteers. One connected responder can claim an open incident;
the senior or assigned responder can resolve it. This coordinates GROWNET
accounts only and does not contact emergency services. It works without AI or
third-party routing services.

## Phase 5: controlled assistant

The dashboard assistant uses retrieval-augmented generation: a small curated
GROWNET guide is searched with a local BM25-style lexical retriever, and the top
three relevant passages ground the model response. The guide covers product
workflows and safety boundaries; it is not a medical knowledge base. The OpenAI
Responses API uses strict function schemas and a small server-side tool
allowlist. Tools can read the signed-in user's request statuses and
location-sharing state; senior accounts can also search nearby eligible
volunteers. Request creation is prepared as a five-minute confirmation and
occurs only after an explicit user action. The assistant has no raw database
tool and cannot create, accept, or resolve SOS incidents.

Assistant turns are scoped to the authenticated account and expire after two
hours. Requests set `store: false`; the application's short-lived conversation
record is stored in MongoDB for context and expires through a TTL index. The UI
discloses that messages are sent to OpenAI. Configure `OPENAI_API_KEY` on the
server; `OPENAI_MODEL` is optional and defaults to `gpt-6.3-astra`. API usage is
billed separately by OpenAI and is not included with ChatGPT access.

Run the auth validation and password hashing tests with `npm test`; run static
checks with `npm run lint` and `npx tsc --noEmit`.

## Phase 6: offline data science and ML

The Python pipeline validates the five CSV tables, produces EDA and contact
graph summaries, builds non-sensitive candidate features, evaluates an
exploratory recommendation baseline with senior-level train/test separation,
and identifies anomaly review candidates. It is batch-only and does not feed
the application or make live assignments. Setup, commands, and data limits are
documented in [intelligence-service/README.md](intelligence-service/README.md).

## Phase 7: community analytics and recognition

The dashboard includes an aggregate community snapshot and volunteer recognition
derived from completed assistance and optional post-completion feedback. It does
not use recognition to determine eligibility, matching, or SOS priority. In
MongoDB mode, live help-request status totals and helper recognition come from
the request collection; member and legacy feedback totals still include the
imported demo collections.

Service providers can register, set availability, request senior/family
approval, and accept eligible connected requests. Seniors can leave one
1-to-5 rating after completion; volunteer recognition in MongoDB mode derives
from completed requests and that optional feedback. Administrator accounts are
provisioned only through the controlled bootstrap command documented in
`SECURITY.md`.

## Phase 8: production readiness foundation

Added a multi-stage standalone Next.js container, a GitHub Actions workflow for
application and Python checks, and focused security, testing, and deployment
guides: [SECURITY.md](SECURITY.md), [TESTING.md](TESTING.md), and
[DEPLOYMENT.md](DEPLOYMENT.md). These provide a repeatable build path and
document controls and remaining review work. They do not certify the system or
replace provider-backed integration tests, an independent security review, or
deployment-specific configuration.

Architecture, route inventory, schema notes, assistant design, and contribution
guidance are in [ARCHITECTURE.md](ARCHITECTURE.md),
[API_DOCUMENTATION.md](API_DOCUMENTATION.md),
[DATABASE_SCHEMA.md](DATABASE_SCHEMA.md),
[AI_AGENT_DESIGN.md](AI_AGENT_DESIGN.md), and [CONTRIBUTING.md](CONTRIBUTING.md).

Without `MONGODB_URI`, the app falls back to `data/grownet-db.json`.

## Getting Started

First, run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.
