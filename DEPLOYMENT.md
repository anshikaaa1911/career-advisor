# Local and deployment notes

## Local application

1. Install Node.js compatible with the checked-in Next.js dependencies.
2. Copy `.env.example` to `.env.local`, provide a unique `SESSION_SECRET`, and configure MongoDB and optional mail/maps/AI providers.
3. Install dependencies with `npm ci`.
4. Run `npm run db:seed` for the local demo dataset. For MongoDB, run `npm run db:mongo:seed` after configuring the database.
5. Run `npm test`, `npx tsc --noEmit`, `npm run lint`, and `npm run build`.
6. Start with `npm run dev`; use `npm start` after a successful production build.

The Python batch pipeline is documented separately at `intelligence-service/README.md`; it is not an online recommendation API.

## Hosting checklist

- Next.js can be hosted on a Node-compatible platform such as Vercel. MongoDB should use a managed deployment with authentication, TLS, backups, and restricted network access.
- Configure environment variables in the host secret manager. Never copy `.env.local` into an image or repository.
- Set `APP_ORIGIN` to the canonical HTTPS origin and configure mail delivery, sender domain, and DNS authentication.
- Restrict Google keys to required APIs and production origins. Keep route and mail credentials server-side.
- Run seed scripts as a controlled one-time operation; do not seed synthetic records into a production account database.
- Configure logs, uptime monitoring, database backup/restore drills, and alert ownership before serving real members.

No hosted environment, production credentials, or deployment target is configured in this repository, so deployment and production behavior have not been verified.
