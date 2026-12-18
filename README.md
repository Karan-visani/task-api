# Task API — Full-Stack Application

A full-stack task management application built using a pnpm monorepo, Express, Prisma, PostgreSQL and Next.js. The entire application can be started using Docker Compose.

## Tech Stack

- **Frontend:** Next.js, React, TypeScript, Tailwind CSS
- **Backend:** Node.js, Express, TypeScript
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Monorepo:** pnpm workspaces
- **Containerization:** Docker and Docker Compose

## Project Structure

```text
task-api/
├── apps/
│   ├── api/                 # Express backend
│   │   ├── prisma/          # Prisma schema, migrations and seed
│   │   └── Dockerfile
│   └── web/                 # Next.js frontend
│       └── Dockerfile
├── packages/
│   └── shared/              # Shared schemas and types
├── docker-compose.yml
├── .dockerignore
├── package.json
├── pnpm-lock.yaml
└── pnpm-workspace.yaml
```

## Prerequisites

Install the following:

- Git
- Docker Desktop
- Docker Compose (included with Docker Desktop)

Make sure Docker Desktop is running before starting the application.

## Getting Started

### 1. Clone the repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd task-api
```

### 2. Configure environment variables

The Docker Compose configuration currently provides local development defaults for PostgreSQL and the API.

The API requires:

| Variable       | Purpose                            |
| -------------- | ---------------------------------- |
| `DATABASE_URL` | PostgreSQL connection string       |
| `JWT_SECRET`   | Secret used for JWT authentication |
| `FRONTEND_URL` | Frontend origin used by the API    |

The frontend API URL is supplied as a Docker build argument:

```text
NEXT_PUBLIC_API_URL=http://localhost:4002
```

If you change the API's published host port, update this build argument and rebuild the frontend.

**Important:** The credentials and JWT fallback in the current Compose configuration are for local development only. Use secure secrets and managed environment variables for production.

### 3. Start the application

From the project root, run:

```bash
docker compose up --build -d
```

Docker Compose will:

1. Build the API and frontend images.
2. Start PostgreSQL.
3. Wait until PostgreSQL passes its healthcheck.
4. Run Prisma database migrations.
5. Execute the database seed script.
6. Start the API after the migration service completes successfully.
7. Start the frontend after the API becomes healthy.

### 4. Access the application

| Service         | URL                          |
| --------------- | ---------------------------- |
| Frontend        | http://localhost:3000        |
| API             | http://localhost:4002        |
| API healthcheck | http://localhost:4002/health |

### 5. Check container status

```bash
docker compose ps -a
```

View application logs:

```bash
docker compose logs -f
```

View individual service logs:

```bash
docker compose logs api
docker compose logs web
docker compose logs postgres
docker compose logs migrate
```

## Database Management

### Migrations

Database migrations are automatically applied during Compose startup using:

```bash
pnpm --filter api exec prisma migrate deploy
```

This applies committed Prisma migrations without creating new migrations.

### Seeding

After migrations, Compose runs:

```bash
pnpm --filter api seed
```

The seed script creates or updates the local demonstration users.

Demo credentials:

| Role  | Email               | Password    |
| ----- | ------------------- | ----------- |
| Admin | admin@example.com   | admin12345  |
| User  | newuser@example.com | password123 |

These are local demonstration credentials only. Do not use them in production.

### Database persistence

PostgreSQL data is stored in a named Docker volume:

```text
postgres-data
```

Stopping or removing the Compose containers does not remove this volume.

## Stopping the Application

Stop and remove the Compose containers and network:

```bash
docker compose down
```

The PostgreSQL named volume is preserved.

To start the application again:

```bash
docker compose up -d
```

**Warning:** The following command removes the database volume and permanently deletes its stored data:

```bash
docker compose down -v
```

Use it only when you intentionally want to reset the local database.

## Troubleshooting

### Port already in use

If Docker reports that a port is already allocated, identify the process using that port and resolve the conflict. If you change the API's published host port, update `NEXT_PUBLIC_API_URL` and rebuild the frontend.

### Migration service fails

Inspect the migration logs:

```bash
docker compose logs migrate
```

Check that PostgreSQL is healthy and that the `DATABASE_URL` uses the Compose service hostname `postgres` and internal port `5432`.

### Check service health

```bash
docker compose ps -a
```

Expected state:

- PostgreSQL: Healthy
- Migration: Exited (0)
- API: Healthy
- Web: Running

## Development Notes

- Services communicate through a Docker Compose bridge network.
- Containers use service names such as `postgres` for internal communication.
- The browser accesses the API through `localhost:4002`, not the internal Docker hostname.
- The API image uses a multi-stage Docker build and runs as a non-root user.
- The Next.js application uses standalone output for its production container.
- Prisma migrations are run using a dedicated migration service.
