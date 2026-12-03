# ReturnDesk

A returns management application built with Next.js (App Router), JavaScript, Tailwind CSS and PostgreSQL. Agents can create and find requests, review their details and notes, and perform permitted lifecycle actions.

**Live application:** https://returndesk.adityalawande1771.workers.dev/

## Prerequisites

- Node.js 20.9 or later and npm
- A PostgreSQL database, such as a Neon project

## Local setup

1. Install dependencies: `npm install`.
2. Create a Neon project and database in the Neon console. From its **Connect** dialog, copy the PostgreSQL connection string, including the SSL parameters provided by Neon.
3. Copy `.env.example` to `.env` and replace the placeholder value of `DATABASE_URL` with the connection string. Keep this file private; it is ignored by Git. Do not post the connection string in chat or commit it.
4. Run `npm run db:check` to test the database connection.
5. Run `npm run db:migrate` to create the schema.
6. Run `npm run db:seed` to add 30 example requests and notes.
7. Run `npm run dev` and open http://localhost:3000.

On Windows PowerShell, use `npm.cmd` in place of `npm` if script execution is disabled.

Run `npm run build` for a production build and `npm start` to serve it. The seed inserts 30 demo requests spanning all statuses and reasons, with notes on some requests. It adds data without deleting existing requests; a second run skips the seed and does not overwrite changes to previously seeded requests. The seed requires migrations first.

For verification, `npm run db:test-schema` checks database constraints in a rolled-back transaction. `npm run db:test-seed` creates a temporary schema inside a rolled-back transaction, applies the migrations there, and checks seed coverage and repeat runs. These checks require a development database; sequence numbers may still be consumed by the schema checks. With the development server running, `npm run test:api` exercises the API against the configured database and deletes the uniquely identified test records afterwards. `API_BASE_URL` can override the default `http://localhost:3000`.

Migrations live in `db/migrations` and run in filename order. The runner records checksums, applies pending migrations in a transaction, and refuses changes to already-applied files. Add a new migration rather than editing an applied one.

## API

All successful responses use `{ "data": ... }`; errors use `{ "error": { "code": "...", "message": "..." } }` with an appropriate HTTP status. IDs and monetary amounts are returned as strings to preserve PostgreSQL precision. JSON requests must use the field names shown below.

- `POST /api/requests`: create with `customer_name`, `customer_email`, `order_number`, `item_identifier`, `item_name`, positive integer `quantity` and `reason`. The server generates the reference and Open status.
- `GET /api/requests`: list active records using optional `search`, `status`, `reason`, `sort`, `page` and `pageSize` query parameters. Search covers customer name/email, order and reference; sort is `newest` (default), `oldest`, `customer` or `reference`. Pages start at 1; page size defaults to 10 and is capped at 100. The response contains `items`, `total`, `page` and `pageSize` inside `data`. Filtering, sorting, counting and pagination are performed in SQL.
- `GET /api/requests/:id`: retrieve a request and its notes in chronological order.
- `PATCH /api/requests/:id`: update any subset of the creation fields while Open or In Review.
- `PATCH /api/requests/:id/status`: pass `status`. Approving also requires `resolution` and, for Refund, a positive `refund_amount` with at most two decimal places. Example: `{ "status": "Approved", "resolution": "Refund", "refund_amount": "12.50" }`.
- `POST /api/requests/:id/notes`: append a note with `{ "body": "..." }`. Notes cannot be edited or deleted through the API.
- `DELETE /api/requests/:id`: soft-delete an Open or Rejected request. Removed records are no longer accessible through the API.

Valid reasons are Damaged, Wrong Item, Size Issue, Not As Described and Changed Mind. The allowed statuses are Open → In Review → Approved → Completed, or In Review → Rejected. Approved, Rejected and Completed details are locked; notes are still accepted on accessible requests in every status.

## Decisions and current status

- JavaScript and Next.js route handlers provide the API in a single application; PostgreSQL provides persistent storage.
- The application uses the Neon serverless driver with a connection scoped to each operation, which also works in Cloudflare Workers. Local migration, seed and test scripts use `pg`. Requests have generated `RET-` references, customer and item details, a status, optional resolution, timestamps and a soft-delete marker. Notes belong to requests and have timestamps and IDs for stable ordering.
- Order and item identifiers are treated as case-insensitive after trimming surrounding spaces. A partial unique index prevents two live requests for the same order and item, including under concurrent writes. A soft-deleted Open request remains live and blocks duplicates because removal does not make it Rejected or Completed; this follows the brief's definition of live, though it means such an item cannot be reopened through the normal interface.
- The schema checks valid statuses, reasons, resolutions, positive quantities, refund amounts and allowed soft-deletion states. API handlers enforce transitions and locked edits while holding a row lock, and expose only note creation. The unique index handles concurrent duplicate creates. Direct database access bypasses API-only rules.
- The interface supports creating and finding requests, editing undecided details, adding notes, transitioning status and removing eligible requests. The responsive layouts still need a visual check at 375px.

**Time spent:** Approximately 5–6 hours of active work. I also had an exam on the submission day.

## Cloudflare Workers deployment

The project includes the OpenNext Cloudflare adapter and Wrangler configuration. Cloudflare deployment requires a Cloudflare account and a Workers deployment. The existing Neon database has already been migrated and seeded; for a new database, run the migration and seed commands above against it first.

1. In Cloudflare Workers, create a Worker from the GitHub repository. Use `npm run cf:build` as the build command and `npx wrangler deploy` as the deploy command. Keep the root directory at the repository root.
2. In the Worker's settings, add `DATABASE_URL` as an encrypted **secret**, using the Neon PostgreSQL connection string. Do not commit it or paste it into a public issue. If the Worker was initially deployed without this secret, add it and redeploy or create a new version with the updated secret.
3. Open the resulting `workers.dev` URL and verify that the request list loads. Check creating a request, adding a note, changing its status, and the mobile layout before submitting the URL.

Alternatively, after authenticating Wrangler on your own machine, use `npm run cf:deploy`, then configure the secret securely with `npx wrangler secret put DATABASE_URL` (paste it only when prompted). Use `npm run cf:preview` for a local Workers-runtime preview. OpenNext warns that Windows support is not complete; use WSL or Cloudflare's Linux build environment if local builds fail.

The Cloudflare bundle and local Workers-runtime API workflow have been checked. The public application's homepage and request-list API returned successful responses after deployment.
