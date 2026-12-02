import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import nextEnv from "@next/env";
import pg from "pg";

nextEnv.loadEnvConfig(process.cwd());
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing.");
const base = process.env.API_BASE_URL || "http://localhost:3000";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
const order = `api-test-${randomUUID()}`;
const details = { customer_name: `Test ${order}`, customer_email: "test@example.com", order_number: order, item_identifier: "item-1", item_name: "Test item", quantity: 1, reason: "Damaged" };

async function call(method, path, body, expected) {
  const response = await fetch(`${base}${path}`, { method, ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
  assert.match(response.headers.get("content-type") || "", /application\/json/);
  const json = await response.json();
  assert.equal(response.status, expected, JSON.stringify(json));
  if (expected >= 400) assert.ok(json.error?.code && json.error?.message);
  return json.data ?? json.error;
}

try {
  await db.connect();
  const created = await call("POST", "/api/requests", details, 201);
  const url = `/api/requests/${created.id}`;
  assert.match(created.reference, /^RET-\d+$/);
  await call("POST", "/api/requests", { ...details, item_identifier: " ITEM-1 " }, 409);
  await call("PATCH", `${url}/status`, { status: "Completed" }, 409);
  await call("POST", `${url}/notes`, { body: "First note" }, 201);
  await call("PATCH", url, { item_name: "Corrected" }, 200);
  await call("PATCH", `${url}/status`, { status: "In Review" }, 200);
  await call("DELETE", url, undefined, 409);
  await call("PATCH", `${url}/status`, { status: "Approved" }, 400);
  await call("PATCH", `${url}/status`, { status: "Approved", resolution: "Refund", refund_amount: 0 }, 400);
  await call("PATCH", `${url}/status`, { status: "Approved", resolution: "Replacement", refund_amount: 5 }, 400);
  await call("PATCH", `${url}/status`, { status: "Approved", resolution: "Refund", refund_amount: "12.50" }, 200);
  await call("PATCH", url, { customer_name: "Changed" }, 409);
  await call("POST", `${url}/notes`, { body: "After approval" }, 201);
  await call("PATCH", `${url}/notes`, { body: "Edited" }, 405);
  await call("PATCH", `${url}/status`, { status: "Completed" }, 200);
  await call("POST", `${url}/notes`, { body: "After completion" }, 201);
  await call("PATCH", `${url}/status`, { status: "In Review" }, 409);
  const record = await call("GET", url, undefined, 200);
  assert.deepEqual(record.notes.map((note) => note.body), ["First note", "After approval", "After completion"]);
  const next = await call("POST", "/api/requests", details, 201);
  const nextUrl = `/api/requests/${next.id}`;
  await call("DELETE", nextUrl, undefined, 200);
  await call("GET", nextUrl, undefined, 404);
  await call("POST", nextUrl + "/notes", { body: "No" }, 404);
  await call("POST", "/api/requests", details, 409);
  const reject = await call("POST", "/api/requests", { ...details, item_identifier: "rejected" }, 201);
  const rejectUrl = `/api/requests/${reject.id}`;
  await call("PATCH", `${rejectUrl}/status`, { status: "In Review" }, 200);
  await call("PATCH", `${rejectUrl}/status`, { status: "Rejected" }, 200);
  await call("PATCH", rejectUrl, { quantity: 2 }, 409);
  await call("POST", `${rejectUrl}/notes`, { body: "After rejection" }, 201);
  await call("PATCH", `${rejectUrl}/status`, { status: "Approved", resolution: "Replacement" }, 409);
  await call("DELETE", rejectUrl, undefined, 200);
  await call("GET", "/api/requests/invalid", undefined, 400);
  const concurrentDetails = { ...details, item_identifier: "concurrent" };
  const concurrent = await Promise.all([0, 1].map(() => fetch(`${base}/api/requests`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(concurrentDetails) })));
  assert.deepEqual(concurrent.map((response) => response.status).sort(), [201, 409]);
  const listUrl = `/api/requests?search=${encodeURIComponent(order)}&sort=oldest&pageSize=1`;
  const firstPage = await call("GET", listUrl, undefined, 200);
  const secondPage = await call("GET", `${listUrl}&page=2`, undefined, 200);
  assert.equal(firstPage.total, 2);
  assert.equal(secondPage.total, 2);
  assert.equal(firstPage.items[0].id, created.id);
  assert.notEqual(firstPage.items[0].id, secondPage.items[0].id);
  const completed = await call("GET", `${listUrl}&status=Completed&reason=Damaged`, undefined, 200);
  assert.equal(completed.total, 1);
  assert.equal(completed.items[0].id, created.id);
  const byReference = await call("GET", `/api/requests?search=${encodeURIComponent(created.reference)}`, undefined, 200);
  assert.equal(byReference.items[0].id, created.id);
  const byCustomer = await call("GET", `/api/requests?search=${encodeURIComponent(details.customer_name)}&status=Open&sort=customer`, undefined, 200);
  assert.equal(byCustomer.total, 1);
  const none = await call("GET", `${listUrl}&status=Completed&reason=Wrong%20Item`, undefined, 200);
  assert.equal(none.total, 0);
  assert.deepEqual(none.items, []);
  const literalPercent = await call("GET", `/api/requests?search=${encodeURIComponent(order + "%")}`, undefined, 200);
  assert.equal(literalPercent.total, 0);
  await call("GET", "/api/requests?sort=invalid", undefined, 400);
  await call("GET", "/api/requests?page=0", undefined, 400);
  await call("GET", "/api/requests?status=Open&status=Rejected", undefined, 400);
  console.log("API lifecycle, validation, removal, notes and concurrent duplicate checks passed.");
} catch (error) {
  console.error("API check failed:", error.message);
  process.exitCode = 1;
} finally {
  // Only test rows with this run's random order identifier are removed.
  try {
    await db.query("DELETE FROM request_notes WHERE request_id IN (SELECT id FROM return_requests WHERE order_number = $1)", [order]);
    await db.query("DELETE FROM return_requests WHERE order_number = $1", [order]);
  } catch (error) {
    console.error("Could not clean up test rows:", error.message);
    process.exitCode = 1;
  }
  await db.end();
}
