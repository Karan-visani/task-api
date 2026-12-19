
# Stage 1: Builder
FROM node:24-alpine AS builder

WORKDIR /app

# Copy workspace manifests for better Docker caching
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY tsconfig.base.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/

# Enable pnpm
RUN corepack enable
RUN corepack prepare pnpm@12.11.2 --activate

# Install all dependencies, including dev dependencies
RUN pnpm install --frozen-lockfile

# Copy application source code and Prisma configuration
COPY apps/api ./apps/api
COPY packages/shared ./packages/shared

# Build shared workspace package
RUN pnpm --filter @task-api/shared build

# Generate Prisma Client
RUN DATABASE_URL="postgresql://user:password@localhost:5432/taskdb" \
    pnpm --filter api exec prisma generate

# Compile API TypeScript
RUN pnpm --filter api build


# Stage 2: Production Dependencies
FROM node:24-alpine AS prod-deps

WORKDIR /app

# Copy workspace manifests
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/

# Copy compiled shared package
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist

# Enable pnpm
RUN corepack enable
RUN corepack prepare pnpm@12.11.2 --activate

# Install production dependencies only
RUN pnpm install --prod --frozen-lockfile


# Stage 3: Production Runtime
FROM node:24-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV COREPACK_HOME=/home/node/.cache/node/corepack

# Enable pnpm for Railway pre-deploy migration command
RUN corepack enable
RUN corepack prepare pnpm@12.11.2 --activate \
    && chown -R node:node /home/node/.cache/node/corepack

# Copy production dependencies and workspace files
COPY --from=prod-deps /app/ ./

# Copy compiled API
COPY --from=builder /app/apps/api/dist ./apps/api/dist

# Copy Prisma configuration and migration files
COPY --from=builder /app/apps/api/prisma.config.ts ./apps/api/prisma.config.ts
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma

RUN chown -R node:node /app

# Use non-root user
USER node

# API port
EXPOSE 4000

# Start API
WORKDIR /app/apps/api
RUN pnpm --version

CMD ["node", "dist/server.js"]
