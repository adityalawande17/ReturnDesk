import nextEnv from "@next/env";
import pg from "pg";
import { seedDemo } from "../db/seed-data.mjs";

nextEnv.loadEnvConfig(process.cwd());
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is missing. Add it to your local .env file.");
  process.exit(1);
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await client.connect();
  await client.query("BEGIN");
  const created = await seedDemo(client);
  await client.query("COMMIT");
  console.log(created ? "Added 30 demo requests and notes." : "Demo data was already seeded; existing records were left unchanged.");
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  console.error("Seed failed. Run migrations first and check the database connection. Code:", error.code || "UNKNOWN");
  process.exitCode = 1;
} finally {
  await client.end();
}
