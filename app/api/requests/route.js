import { pool } from "@/lib/db";
import { handleError, methodNotAllowed, readBody, success } from "@/lib/api";
import { validateDetails } from "@/lib/requests";

export async function POST(request) {
  try {
    const data = validateDetails(await readBody(request));
    const keys = Object.keys(data);
    const result = await pool.query(`INSERT INTO return_requests (${keys.join(", ")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING *`, keys.map((key) => data[key]));
    return success(result.rows[0], 201);
  } catch (error) { return handleError(error); }
}

export const GET = () => methodNotAllowed("POST, OPTIONS");
export const PUT = GET;
export const PATCH = GET;
export const DELETE = GET;
