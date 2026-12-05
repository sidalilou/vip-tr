# Repository agent instructions

- Implement production-minded MVP changes; do not add payments, live tracking, a driver app, or AI assistant behavior.
- Use the existing monorepo boundaries: shared validation/domain in `packages/shared`, API enforcement in `apps/api`, web UX in `apps/web`, and Expo UX in `apps/customer`.
- Validate untrusted input and fleet capacity on both clients and the API. The API is authoritative.
- Store local pickup times only through Luxon IANA timezone parsing and persist UTC/database timestamptz values plus the IANA timezone.
- Treat every customer submission as `REQUESTED`; never imply dispatch confirmation until a valid server transition and quote exist.
- Internal notes must never enter public booking responses or customer email bodies.
- Preserve optimistic-concurrency versions, status-transition rules, and explicit notification delivery state.
- Follow current package compatibility, keep lockfiles, run focused tests first, then repository type checks/build/audit.
- No invented company information, credentials, real vehicle guarantees, or committed secrets.
