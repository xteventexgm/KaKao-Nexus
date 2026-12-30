# ==============================================================================
# KAKAO NEXUS — Frontend Web Dockerfile (Multi-stage, Node.js 24 Alpine, no-root)
# Alineado con hardening Trivy del Backend (sin curl ni npm/npx/yarn globales en runner)
# Build context: team-core/web
#   docker build -t kakao-nexus-web team-core/web
# ==============================================================================

FROM node:24-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json* ./
RUN npm ci

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
ARG NEXT_PUBLIC_WS_URL=http://localhost:4000
ARG NEXT_PUBLIC_METABASE_URL=http://localhost:3001
ARG NEXT_PUBLIC_GRAFANA_URL=http://localhost:3002
ARG NEXT_PUBLIC_ENABLE_DEMO_SWITCHER=false
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL \
    NEXT_PUBLIC_METABASE_URL=$NEXT_PUBLIC_METABASE_URL \
    NEXT_PUBLIC_GRAFANA_URL=$NEXT_PUBLIC_GRAFANA_URL \
    NEXT_PUBLIC_ENABLE_DEMO_SWITCHER=$NEXT_PUBLIC_ENABLE_DEMO_SWITCHER \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Retirar npm/npx/yarn/corepack del stage runner para reducir superficie Trivy (H-08)
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/yarn /usr/local/bin/yarnpkg /usr/local/lib/node_modules/corepack /usr/local/bin/corepack

COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
