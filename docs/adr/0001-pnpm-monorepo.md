# ADR-001: Adopt a pnpm Monorepo

**Status:** Accepted

**Date:** 2026-12-23

## Context

The project contains multiple applications and shared resources:

- Express API (`apps/api`)
- Next.js frontend (`apps/web`)
- Shared TypeScript package (`packages/shared`)

Managing these in separate repositories would require additional coordination and make sharing types, schemas, and common utilities more difficult.

We needed a structure that allowed multiple applications to be maintained together while keeping their responsibilities separated.

## Decision

We decided to use a **pnpm monorepo** with pnpm workspaces.

The repository contains separate application directories and a shared package. Workspace dependencies allow applications to reuse shared code without publishing it as an external package.

## Consequences

**Benefits:**

- Centralized code management.
- Shared types and schemas between frontend and backend.
- Consistent dependency management.
- Easier coordination of changes across applications.
- Common tooling and CI workflows.

**Trade-offs:**

- Repository configuration is more complex.
- Build and deployment pipelines must account for workspace dependencies.
- Changes in shared packages can affect multiple applications.
