import nextEnv from "@next/env";
import pg from "pg";

nextEnv.loadEnvConfig(process.cwd());
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is missing. Add it to your local .env file.");
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await client.connect();
  await client.query("SELECT 1");
  console.log("PostgreSQL connection successful.");
} catch (error) {
  if (["ENOTFOUND", "EAI_AGAIN"].includes(error.code)) {
    console.error("Could not resolve the database hostname. Check your network connection and Neon connection string, then try again.");
  } else {
    console.error("Could not connect to PostgreSQL. Check DATABASE_URL and network access.");
  }
  process.exitCode = 1;
} finally {
  await client.end();
}
