# ADR-002: Use PostgreSQL with Prisma ORM

**Status:** Accepted

**Date:** 2026-12-23

## Context

The application needs persistent storage for users and tasks.

These entities have a relational structure: one user can own multiple tasks. The application also requires reliable data integrity, database migrations, and integration with a TypeScript backend.

We needed a database and ORM that could support these requirements.

## Decision

We decided to use **PostgreSQL as the relational database** and **Prisma as the ORM**.

PostgreSQL stores application data, while Prisma provides a type-safe interface for database operations.

Prisma schema definitions and migrations are maintained within the API application.

## Consequences

**Benefits:**

- Reliable relational data management.
- Foreign key constraints and data integrity.
- Type-safe database queries.
- Version-controlled database migrations.
- Good integration with TypeScript and Node.js.

**Trade-offs:**

- Requires database configuration and management.
- Schema changes need migration planning.
- Prisma introduces an additional abstraction and dependency.
- Database migrations must be handled carefully across staging and production.
