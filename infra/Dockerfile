FROM node:24-bookworm-slim AS base
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/customer/package.json apps/customer/
COPY packages/shared/package.json packages/shared/
COPY packages/shared/src packages/shared/src

FROM base AS web-build
RUN npm ci -w @vip/web -w @vip/shared
COPY apps/web apps/web
ARG PUBLIC_ORIGIN
RUN test -n "$PUBLIC_ORIGIN" && ACA_POC=true NEXT_PUBLIC_API_URL="$PUBLIC_ORIGIN" npm run build -w @vip/web

FROM node:24-bookworm-slim AS web
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=web-build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=web-build /app/apps/web/.next/static apps/web/.next/static
COPY --from=web-build /app/apps/web/public apps/web/public
USER node
CMD ["node","apps/web/server.js"]

FROM base AS api
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && apt-get clean
RUN npm ci -w @vip/api -w @vip/shared
COPY apps/api apps/api
COPY infra/check-database.mjs infra/
RUN DATABASE_URL=postgresql://localhost/generate_only npm run db:generate
ENV NODE_ENV=production PORT=3001
USER node
CMD ["node","--import","tsx","--import","./infra/check-database.mjs","apps/api/src/server.ts"]
