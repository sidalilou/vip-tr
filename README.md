# VIP Transportation MVP

This monorepo contains a Next.js public/dispatch application, an Expo customer app, a Fastify API, Prisma/PostgreSQL persistence, and shared booking/domain rules.

## Implemented boundaries

- Customer requests are always `REQUESTED` until dispatch explicitly confirms them.
- No payments, live tracking, driver app, or AI assistant.
- The dispatch dashboard requires `ADMIN_PASSWORD_HASH`; generate it with `npm run admin:hash -w @vip/api -- 'your-password'`.
- Dispatch must explicitly attest that availability was checked in the operator’s fleet schedule before the API accepts confirmation. This MVP has no integrated live calendar.
- Fleet, amenities, and capacities in `packages/shared/src/index.ts` are illustrative assumptions. Operators must replace them and keep API-side configuration in sync.
- Optional email sign-in/My Trips is not included. Guest bookings are not associated with future accounts and are not publicly enumerable.

## Local setup

Requirements: Node.js 24.3+, npm 11+, and PostgreSQL 16+.

```bash
cp .env.example .env
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev:api
npm run dev:web
npm run dev:customer
```

Start PostgreSQL with Docker:

```bash
docker run --name vip-postgres -e POSTGRES_USER=vip -e POSTGRES_PASSWORD=vip -e POSTGRES_DB=vip -p 5432:5432 -d postgres:16
```

Generate an administrator password hash and place it in `.env`:

```bash
npm run admin:hash -w @vip/api -- 'choose-a-long-unique-password'
```

The API refuses to start without a valid administrator scrypt hash.

Email delivery is explicit: configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM for real delivery. Without SMTP, delivery records are marked `FAILED` and remain visible in the dispatch dashboard.

## Operations

- Run migrations before starting the API in each environment.
- Use a managed PostgreSQL database and encrypted secret storage.
- Set CORS_ORIGINS to exact web origins and set NODE_ENV=production.
- Forwarded client IPs are ignored by default. Set TRUSTED_PROXIES only to the exact proxy IPs/CIDRs used by the deployment; never use an unrestricted network. Configure the edge proxy to overwrite or sanitize incoming forwarding headers.
- For native device testing, set EXPO_PUBLIC_API_URL to an API host reachable from the device (not its localhost).
- Cookies are HttpOnly and Secure in production; serve the API and dashboard over HTTPS.
- Back up PostgreSQL and retain only the minimum necessary customer data.
- Notification records can expose delivery failures but must not expose internal notes to customers.
- Deploying a public demo requires an operator-owned hosting target, PostgreSQL, and configured secrets; no deployment credentials or database are included in this repository.
- Pushes to `preview/static-booking` publish the [visual preview](https://sidalilou.github.io/vip-tr/) through GitHub Pages. To reproduce the export, run `PAGES_BASE_PATH=/vip-tr NEXT_PUBLIC_DEMO_MODE=true npm run build -w @vip/web` and serve `apps/web/out` at `/vip-tr/`. Try Night view or review an itinerary using sample details. Submissions and dispatch login are disabled.
- Current `npm audit --omit=dev` reports high-severity `effect` advisories through Prisma's pinned config dependency and moderate `minimatch` advisories through Expo fingerprint. `npm audit fix --force` proposes major downgrades to Prisma 6 and Expo 52, so those incompatible downgrades are intentionally not applied; keep both advisories visible and recheck for compatible upstream releases.
- Concurrent dispatch updates use optimistic `version` checks.

## Verification

```bash
npm run typecheck
npm test
npm run test:integration
npm run test:browser
npm run build
npm run audit:production
```

Dependency advisories are reported in audit output; an audit result cannot prove that updated dependencies eliminate every vulnerability.
