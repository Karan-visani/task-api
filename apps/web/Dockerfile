
# Stage 1: Builder
FROM node:24-alpine AS builder

WORKDIR /app

# Copy root workspace manifests
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY tsconfig.base.json ./

# Copy package manifests for all workspace packages
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/

# Enable pnpm
RUN corepack enable
RUN corepack prepare pnpm@12.11.2 --activate

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy frontend and shared package source
COPY apps/web ./apps/web
COPY packages/shared ./packages/shared

# Build shared package
RUN pnpm --filter @task-api/shared build

# API URL embedded into the Next.js client bundle
ARG NEXT_PUBLIC_API_URL=http://localhost:4000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

# Build Next.js application
RUN pnpm --filter web build


# Stage 2: Production Runtime
FROM node:24-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Copy standalone Next.js output
COPY --from=builder --chown=node:node /app/apps/web/.next/standalone ./

# Copy static assets to the correct monorepo location
COPY --from=builder --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static

# Copy public assets
COPY --from=builder --chown=node:node /app/apps/web/public ./apps/web/public

# Run as non-root user
USER node

EXPOSE 3000

# Start Next.js from its actual location
WORKDIR /app/apps/web

CMD ["node", "server.js"]