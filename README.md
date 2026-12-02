# ReturnDesk

A returns management application built with Next.js (App Router), JavaScript, Tailwind CSS and PostgreSQL. Development is in Phase 1; return requests and business workflows are not implemented yet.

## Prerequisites

- Node.js 20.9 or later and npm
- A PostgreSQL database, such as a Neon project

## Local setup

1. Install dependencies: `npm install`.
2. Create a Neon project and database in the Neon console. From its **Connect** dialog, copy the PostgreSQL connection string, including the SSL parameters provided by Neon.
3. Copy `.env.example` to `.env` and replace the placeholder value of `DATABASE_URL` with the connection string. Keep this file private; it is ignored by Git. Do not post the connection string in chat or commit it.
4. Run `npm run db:check` to test the database connection.
5. Run `npm run dev` and open http://localhost:3000.

On Windows PowerShell, use `npm.cmd` in place of `npm` if script execution is disabled.

Run `npm run build` for a production build and `npm start` to serve it. Database migrations and seed data will be added in a later phase; there is no schema yet.

## Decisions and current status

- JavaScript and Next.js route handlers are planned for a single application; PostgreSQL provides persistent storage.
- The `pg` driver is used for database access. The data model, API and query strategy will be documented as they are implemented.
- The interface is currently a placeholder. Request management, lifecycle rules, notes, search, migrations, seed data and deployment are not yet implemented.
- See [PROJECT_PLAN.md](PROJECT_PLAN.md) for phases, priorities and the Git workflow.

Deployment URL and actual time spent will be recorded when available.
