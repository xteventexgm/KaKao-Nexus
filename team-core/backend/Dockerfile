# ==============================================================================
# KAKAO NEXUS — Backend Dockerfile (Multi-stage, Node.js 24 LTS, no-root)
# Build context: raíz del monorepo KaKao-Nexus/
#   docker build -f team-core/backend/Dockerfile -t kakao-nexus-backend .
# ==============================================================================

FROM node:24-slim AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates curl && rm -rf /var/lib/apt/lists/*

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
RUN mkdir -p /app/team-core/backend/tmp/uploads && chown -R node:node /app
USER node

EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://localhost:4000/api/v1/health/live || exit 1

CMD ["node", "dist/main.js"]
