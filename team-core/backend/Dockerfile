# ==============================================================================
# KAKAO NEXUS — Backend Dockerfile (Multi-stage, Node.js 24 LTS Alpine, no-root)
# Hardened (H-08): sin Debian 12 (elimina CVE-2023-45853) y sin npm/npx/yarn global en runner.
# Build context: raíz del monorepo KaKao-Nexus/
#   docker build -f team-core/backend/Dockerfile -t kakao-nexus-backend .
# ==============================================================================

FROM node:24-alpine AS base
WORKDIR /app
RUN apk upgrade --no-cache && apk add --no-cache openssl ca-certificates

FROM base AS contracts-builder
WORKDIR /app/packages/contracts
COPY packages/contracts/package*.json ./
RUN npm ci
COPY packages/contracts/tsconfig.json ./
COPY packages/contracts/src ./src
RUN npm run build

FROM base AS backend-builder
WORKDIR /app
COPY --from=contracts-builder /app/packages/contracts /app/packages/contracts
WORKDIR /app/team-core/backend
COPY team-core/backend/package*.json ./
RUN npm ci
COPY team-core/backend/prisma ./prisma
RUN npx prisma generate
COPY team-core/backend/tsconfig*.json team-core/backend/nest-cli.json ./
COPY team-core/backend/src ./src
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=contracts-builder /app/packages/contracts /app/packages/contracts
WORKDIR /app/team-core/backend
COPY --from=backend-builder /app/team-core/backend/package*.json ./
COPY --from=backend-builder /app/team-core/backend/node_modules ./node_modules
COPY --from=backend-builder /app/team-core/backend/dist ./dist
COPY --from=backend-builder /app/team-core/backend/prisma ./prisma
COPY team-core/backend/docker-entrypoint.sh ./docker-entrypoint.sh
RUN sed -i 's/\r$//' ./docker-entrypoint.sh \
  && chmod +x ./docker-entrypoint.sh \
  && mkdir -p /app/team-core/backend/tmp/uploads \
  && chown -R node:node /app \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /usr/local/lib/node_modules/corepack /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg
USER node

EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/api/v1/health/live').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["./docker-entrypoint.sh"]
