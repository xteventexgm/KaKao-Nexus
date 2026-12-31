# ==============================================================================
# KAKAO NEXUS — iot-ingestion-svc Dockerfile (Multi-stage, Node 24 Alpine, no-root)
# Endurecido (H-08): sin Debian 12 y sin npm/npx/yarn global en runner.
# Build context: raiz del monorepo KaKao-Nexus/
#   docker build -f team-automation/iot-ingestion-svc/Dockerfile -t kakao-nexus-iot-ingestion .
# ==============================================================================

FROM node:24-alpine AS base
WORKDIR /app
RUN apk upgrade --no-cache && apk add --no-cache ca-certificates

FROM base AS contracts-builder
WORKDIR /app/packages/contracts
COPY packages/contracts/package*.json ./
RUN npm ci
COPY packages/contracts/tsconfig.json ./
COPY packages/contracts/src ./src
RUN npm run build

FROM base AS ingestion-builder
WORKDIR /app
COPY --from=contracts-builder /app/packages/contracts /app/packages/contracts
WORKDIR /app/team-automation/iot-ingestion-svc
COPY team-automation/iot-ingestion-svc/package*.json ./
RUN npm ci
COPY team-automation/iot-ingestion-svc/tsconfig.json ./
COPY team-automation/iot-ingestion-svc/src ./src
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=contracts-builder /app/packages/contracts /app/packages/contracts
WORKDIR /app/team-automation/iot-ingestion-svc
COPY --from=ingestion-builder /app/team-automation/iot-ingestion-svc/package*.json ./
COPY --from=ingestion-builder /app/team-automation/iot-ingestion-svc/node_modules ./node_modules
COPY --from=ingestion-builder /app/team-automation/iot-ingestion-svc/dist ./dist
COPY team-automation/iot-ingestion-svc/sql ./sql
RUN chown -R node:node /app \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /usr/local/lib/node_modules/corepack /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg
USER node

EXPOSE 4010
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4010/health/live').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/main.js"]
