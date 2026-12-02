import { transaction } from "@/lib/db";
import { fail, handleError, methodNotAllowed, readBody, requestId, success } from "@/lib/api";
import { findRequest } from "@/lib/requests";

export async function POST(request, { params }) {
  try {
    const id = requestId((await params).id);
    const body = await readBody(request);
    if (Object.keys(body).some((key) => key !== "body")) fail(400, "INVALID_FIELD", "Only the note body is accepted.");
    if (typeof body.body !== "string" || !body.body.trim() || body.body.trim().length > 10000) fail(400, "VALIDATION_ERROR", "Note body must contain 1 to 10000 characters.");
    const note = await transaction(async (client) => {
      await findRequest(client, id, true);
      const result = await client.query("INSERT INTO request_notes (request_id, body) VALUES ($1, $2) RETURNING *", [id, body.body.trim()]);
      return result.rows[0];
    });
    return success(note, 201);
  } catch (error) { return handleError(error); }
}

export const GET = () => methodNotAllowed("POST, OPTIONS");
export const PUT = GET;
export const PATCH = GET;
export const DELETE = GET;
