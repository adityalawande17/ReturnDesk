import nextEnv from "@next/env";
import pg from "pg";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

nextEnv.loadEnvConfig(process.cwd());
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing.");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
const order = `schema-test-${randomUUID()}`;
const insert = `INSERT INTO return_requests
  (customer_name, customer_email, order_number, item_identifier, item_name, quantity, reason, status, resolution, refund_amount, deleted_at)
  VALUES ('Test', 'test@example.com', $1, $2, 'Test item', $3, 'Damaged', $4, $5, $6, $7) RETURNING id, reference`;

async function expectConstraint(sql, values, code) {
  await client.query("SAVEPOINT constraint_test");
  try {
    await client.query(sql, values);
    throw new Error(`Expected database error ${code}`);
  } catch (error) {
    if (error.code !== code) throw error;
  } finally {
    await client.query("ROLLBACK TO SAVEPOINT constraint_test");
    await client.query("RELEASE SAVEPOINT constraint_test");
  }
}

try {
  await client.connect();
  await client.query("BEGIN");
  const first = await client.query(insert, [order, 'SKU-1', 1, 'Open', null, null, null]);
  assert.match(first.rows[0].reference, /^RET-\d+$/);
  await expectConstraint(insert, [` ${order.toUpperCase()} `, ' sku-1 ', 1, 'In Review', null, null, null], '23505');
  await expectConstraint(insert, [order, 'other', 0, 'Open', null, null, null], '23514');
  await expectConstraint(insert, [order, 'other', 1, 'Approved', 'Refund', null, null], '23514');
  await expectConstraint(insert, [order, 'other', 1, 'Approved', 'Replacement', 5, null], '23514');
  await expectConstraint(insert, [order, 'other', 1, 'In Review', null, null, new Date()], '23514');
  await client.query("UPDATE return_requests SET deleted_at = now() WHERE id = $1", [first.rows[0].id]);
  await expectConstraint(insert, [order, 'sku-1', 1, 'Open', null, null, null], '23505');
  await client.query("UPDATE return_requests SET deleted_at = NULL, status = 'Rejected' WHERE id = $1", [first.rows[0].id]);
  await client.query(insert, [order, 'sku-1', 1, 'Open', null, null, null]);
  await client.query("INSERT INTO request_notes (request_id, body) VALUES ($1, $2)", [first.rows[0].id, 'A note']);
  await expectConstraint("INSERT INTO request_notes (request_id, body) VALUES ($1, $2)", [first.rows[0].id, '  '], '23514');
  console.log("Schema constraint checks passed. Test rows will be rolled back.");
} catch (error) {
  console.error("Schema check failed:", error.message);
  process.exitCode = 1;
} finally {
  await client.query("ROLLBACK").catch(() => {});
  await client.end();
}
