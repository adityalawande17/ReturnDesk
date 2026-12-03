import { Client } from "@neondatabase/serverless";

// Workers cannot reuse connections between requests. Each operation owns its client.
async function withClient(work) {
  const client = new Client(process.env.DATABASE_URL);
  try {
    await client.connect();
    return await work(client);
  } finally {
    await client.end();
  }
}

export const pool = { query: (text, values) => withClient((client) => client.query(text, values)) };

export async function transaction(work) {
  return withClient(async (client) => {
    await client.query("BEGIN");
    try {
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}
