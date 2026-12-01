FROM node:24-slim AS base
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/

FROM base AS build
RUN pnpm install --frozen-lockfile --filter server
COPY apps/server apps/server
WORKDIR /app/apps/server

RUN DATABASE_URL=postgresql://build:build@localhost:5432/build pnpm prisma generate \
  && pnpm build

FROM base AS prod-deps
RUN pnpm install --frozen-lockfile --prod --filter server

FROM node:24-slim AS runtime
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/apps/server/node_modules ./apps/server/node_modules
COPY --from=build /app/apps/server/dist ./apps/server/dist
COPY apps/server/package.json apps/server/prisma.config.ts ./apps/server/
COPY apps/server/prisma ./apps/server/prisma
WORKDIR /app/apps/server
USER node
CMD ["node", "dist/main.js"]