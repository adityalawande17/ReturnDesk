const customers = ["Aarav Mehta", "Maya Kapoor", "Rohan Shah", "Anika Nair", "Dev Patel", "Isha Rao", "Kabir Jain", "Nisha Sen", "Arjun Das", "Sara Iyer"];
const products = ["Cotton shirt", "Running shoes", "Ceramic mug", "Canvas backpack", "Denim jacket", "Wireless mouse"];
const statuses = ["Open", "In Review", "Approved", "Rejected", "Completed"];
const reasons = ["Damaged", "Wrong Item", "Size Issue", "Not As Described", "Changed Mind"];
const resolutions = ["Refund", "Replacement", "Store Credit"];
const seedName = "demo_requests_v1";

// The caller owns the transaction. Existing seed records are never overwritten.
export async function seedDemo(client) {
  await client.query("SELECT pg_advisory_xact_lock(725184903)");
  const previous = await client.query("SELECT 1 FROM seed_runs WHERE name = $1", [seedName]);
  if (previous.rowCount) return false;

  for (let i = 0; i < 30; i++) {
    const number = String(i + 1).padStart(3, "0");
    const status = statuses[i % statuses.length];
    const resolution = ["Approved", "Completed"].includes(status) ? resolutions[Math.floor(i / 5) % resolutions.length] : null;
    const amount = resolution === "Refund" ? (499 + i * 25).toFixed(2) : null;
    const createdAt = new Date(Date.now() - (30 - i) * 86400000);
    const inserted = await client.query(`INSERT INTO return_requests
      (customer_name, customer_email, order_number, item_identifier, item_name, quantity, reason, status, resolution, refund_amount, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11) RETURNING id`, [
      customers[i % customers.length], `customer${number}@example.com`, `DEMO-ORDER-${number}`,
      `DEMO-SKU-${String((i % products.length) + 1).padStart(3, "0")}`, products[i % products.length],
      (i % 3) + 1, reasons[Math.floor(i / 5) % reasons.length], status, resolution, amount, createdAt,
    ]);
    if (i % 2 === 0) {
      await client.query("INSERT INTO request_notes (request_id, body, created_at) VALUES ($1, $2, $3)", [inserted.rows[0].id, "Customer contacted the support desk about this item.", createdAt]);
      if (status !== "Open") await client.query("INSERT INTO request_notes (request_id, body, created_at) VALUES ($1, $2, $3)", [inserted.rows[0].id, "Request reviewed by the support team.", new Date(createdAt.getTime() + 3600000)]);
    }
  }
  await client.query("INSERT INTO seed_runs (name) VALUES ($1)", [seedName]);
  return true;
}
