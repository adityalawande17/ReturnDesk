import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import nextEnv from "@next/env";
import pg from "pg";
import { seedDemo } from "../db/seed-data.mjs";

nextEnv.loadEnvConfig(process.cwd());
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing.");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
const schema = `seed_test_${randomBytes(8).toString("hex")}`;
try {
  await client.connect();
  await client.query("BEGIN");
  // This schema and all its test data are rolled back, leaving existing data untouched.
  await client.query(`CREATE SCHEMA "${schema}"`);
  await client.query(`SET LOCAL search_path TO "${schema}"`);
  for (const file of ["001_initial_schema.sql", "002_seed_runs.sql"]) {
    await client.query(await readFile(new URL(`../db/migrations/${file}`, import.meta.url), "utf8"));
  }
  assert.equal(await seedDemo(client), true);
  assert.equal(await seedDemo(client), false);
  const result = await client.query(`SELECT count(*)::int AS total, count(DISTINCT status)::int AS statuses,
    count(DISTINCT reason)::int AS reasons, (SELECT count(*)::int FROM request_notes) AS notes FROM return_requests`);
  assert.deepEqual(result.rows[0], { total: 30, statuses: 5, reasons: 5, notes: 27 });
  console.log("Clean-schema seed and repeat-run checks passed; test data will be rolled back.");
} catch (error) {
  console.error("Seed check failed:", error.message);
  process.exitCode = 1;
} finally {
  await client.query("ROLLBACK").catch(() => {});
  await client.end();
}
