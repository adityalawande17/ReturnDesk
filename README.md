# ReturnDesk

A returns management application built with Next.js (App Router), JavaScript, Tailwind CSS and PostgreSQL. The database foundation is in place; the request API and interface are not implemented yet.

## Prerequisites

- Node.js 20.9 or later and npm
- A PostgreSQL database, such as a Neon project

## Local setup

1. Install dependencies: `npm install`.
2. Create a Neon project and database in the Neon console. From its **Connect** dialog, copy the PostgreSQL connection string, including the SSL parameters provided by Neon.
3. Copy `.env.example` to `.env` and replace the placeholder value of `DATABASE_URL` with the connection string. Keep this file private; it is ignored by Git. Do not post the connection string in chat or commit it.
4. Run `npm run db:check` to test the database connection.
5. Run `npm run db:migrate` to create the schema, then `npm run dev` and open http://localhost:3000.

On Windows PowerShell, use `npm.cmd` in place of `npm` if script execution is disabled.

Run `npm run build` for a production build and `npm start` to serve it. `npm run db:test-schema` runs database constraint checks inside a rolled-back transaction (sequence numbers may still be consumed). Seed data will be added in a later phase.

Migrations live in `db/migrations` and run in filename order. The runner records checksums, applies pending migrations in a transaction, and refuses changes to already-applied files. Add a new migration rather than editing an applied one.

## Decisions and current status

- JavaScript and Next.js route handlers are planned for a single application; PostgreSQL provides persistent storage.
- The `pg` driver is used for database access. Requests have generated `RET-` references, customer and item details, a status, optional resolution, timestamps and a soft-delete marker. Notes belong to requests and have timestamps and IDs for stable ordering.
- Order and item identifiers are treated as case-insensitive after trimming surrounding spaces. A partial unique index prevents two live requests for the same order and item, including under concurrent writes. A soft-deleted Open request remains live and blocks duplicates because removal does not make it Rejected or Completed; this follows the brief's definition of live, though it means such an item cannot be reopened through the normal interface.
- The schema checks valid statuses, reasons, resolutions, positive quantities, refund amounts and allowed soft-deletion states. It does not yet enforce status transitions, locked edits or append-only notes: those server rules and their API tests are planned for Phase 3.
- The interface is currently a placeholder. Request management, lifecycle actions, notes, search, seed data and deployment are not yet implemented.

Deployment URL and actual time spent will be recorded when available.
