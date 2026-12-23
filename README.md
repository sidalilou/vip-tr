# Auvrélis · Private journeys

This monorepo contains an installable Next.js PWA, dispatch dashboard, Expo customer app, Fastify API, Prisma/PostgreSQL persistence, and shared booking/domain rules. Auvrélis is a working name, not a cleared trademark.

## Try the POC

[Open the public PWA](https://sidalilou.github.io/vip-tr/). On iPhone, use Safari → Share → Add to Home Screen. On Android, use Chrome → Install app or Add to Home screen. Connection required. The optional offline notice does not cache private data or queue submissions.

Select **Plan your journey → Try the SFO example → Review summary → Simulate request**. In **My trip**, play the illustrative route, send a sample message, then **Simulate fleet desk**. Set a sample quote, check partner availability, confirm, assign the example unit and advance through pickup to completion. Switch back to the guest view to rate the experience and simulate a tip. This is an in-memory tour: use fictional information only, stay in one tab and reload to reset. No reservations, email, location requests or financial transactions leave the page.

The connected service is separate. Guests use their private reference and email to retrieve `/api/trips/lookup` by POST. This is not verified account ownership. Keep references private; the legacy reference-only URL also returns a limited summary. Messages are relayed by dispatch, not sent to a driver device. `/dispatch` handles authenticated quotes, availability, assignments, phase changes and replies. Use Reload trip & messages to pick up changes. The sample map never reflects an actual vehicle position.

The PWA suggests common Bay Area addresses locally for pickup, destination and stops. Connected builds additionally send the address fragment (3–180 characters, after 350 ms) via `/api/addresses` to Azure Maps when the server has `AZURE_MAPS_KEY`. No key is bundled in the client. Search is biased toward San Francisco, US. Free text remains available when search is offline. Set provider quotas, verify permitted use and disclose the address processor before collecting real data.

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
- Pushes to `preview/static-booking` publish the interactive tour through GitHub Pages. To reproduce the export, run `PAGES_BASE_PATH=/vip-tr NEXT_PUBLIC_DEMO_MODE=true npm run build -w @vip/web` and serve `apps/web/out` at `/vip-tr/`. Run `npx playwright test -c tests/preview.config.ts` against that export. The workflow checks the public home, booking, trip and manifest files against the build.
- Current `npm audit --omit=dev` reports high-severity `effect` advisories through Prisma's pinned config dependency and moderate `minimatch` advisories through Expo fingerprint. `npm audit fix --force` proposes major downgrades to Prisma 6 and Expo 52, so those incompatible downgrades are intentionally not applied; keep both advisories visible and recheck for compatible upstream releases.
- Concurrent dispatch updates use optimistic `version` checks.
- Retain only operationally necessary details. Limit access to trip messages, set an operator-approved deletion and backup expiration schedule before launch, and redact references from access logs. Deleting a booking cascades to its messages and notifications.

## Azure POC (opt-in, not GitHub Pages)

Use an existing Consumption Container Apps environment, ACR, Key Vault and a **dedicated user-assigned identity** in the selected resource group. The template adds only `auvrelis-poc`: Next.js on HTTPS, a Fastify sidecar on loopback via Next rewrites, minimum zero and maximum one replica, plus migration at replica startup. Expect cold starts. Logs, ACR, outbound traffic and PostgreSQL can still cost money. One replica limits in-process rate limiting to a single instance; verify trusted proxy handling before real traffic.

1. In the existing PostgreSQL Flexible Server **only if capacity, permissions and networking allow**, provision an isolated `auvrelis_poc` database and separate `auvrelis_migrate` (DDL) and `auvrelis_app` (runtime DML) roles. Set default privileges for the migration owner so runtime can access new application tables. Never use another project's database, credentials or admin role. Restrict network access to the environment, configure TLS and test restores.
2. In Key Vault set `auvrelis-database-url` (runtime URL ending `/auvrelis_poc?sslmode=verify-full`), `auvrelis-migration-url` (migration URL ending `/auvrelis_poc?sslmode=require&sslaccept=strict`) and `auvrelis-admin-password-hash` (scrypt). Use `postgresql://` and the Azure server FQDN. Give the app identity pull permission on the two ACR repositories and read access only to these secrets. SMTP is intentionally absent from this POC; delivery failures remain visible.
3. Configure GitHub environment `azure-poc` with manual review, protected `main` only, and Entra OIDC subject `repo:sidalilou/vip-tr:environment:azure-poc`, audience `api://AzureADTokenExchange`. Grant the deployment identity ACR push, read of the existing environment and registry, scoped deployment and Container App write, and permission to assign the dedicated identity. Do not reuse an identity federated to another repository.
   To enable live address search, store `auvrelis-maps-key` in that vault and set `AZURE_MAPS_ENABLED=true`. Without it only the local suggestions work.
4. Set environment **variables** `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_RESOURCE_GROUP`, `AZURE_CONTAINER_ENVIRONMENT`, `AZURE_REGISTRY`, `AZURE_IDENTITY`, `AZURE_KEY_VAULT` (resource names, not URLs). No database connection string or password belongs in the workflow. Resolve audit findings, review the resource names, run CI and merge the approved workflow into `main` before running **Actions → Azure POC → Run workflow** on `main`. Preview branch infrastructure changes only validate the template. The workflow uses the existing environment's default DNS suffix and checks the published health, fleet, manifest and web routes. Revert to the previous healthy image pair for rollback; database changes must remain backward compatible.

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
