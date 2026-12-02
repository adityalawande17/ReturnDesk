import { transaction } from "@/lib/db";
import { fail, handleError, methodNotAllowed, readBody, requestId, success } from "@/lib/api";
import { findRequest, validateDetails } from "@/lib/requests";

export async function GET(_request, { params }) {
  try {
    const id = requestId((await params).id);
    const result = await transaction(async (client) => {
      const record = await findRequest(client, id, true);
      const notes = await client.query("SELECT id, request_id, body, created_at FROM request_notes WHERE request_id = $1 ORDER BY created_at, id", [id]);
      return { ...record, notes: notes.rows };
    });
    return success(result);
  } catch (error) { return handleError(error); }
}

export async function PATCH(request, { params }) {
  try {
    const id = requestId((await params).id);
    const values = validateDetails(await readBody(request), true);
    const result = await transaction(async (client) => {
      const record = await findRequest(client, id, true);
      if (!["Open", "In Review"].includes(record.status)) fail(409, "REQUEST_LOCKED", "Details cannot be edited after a decision.");
      const keys = Object.keys(values);
      const updated = await client.query(`UPDATE return_requests SET ${keys.map((key, i) => `${key} = $${i + 1}`).join(", ")}, updated_at = now() WHERE id = $${keys.length + 1} RETURNING *`, [...keys.map((key) => values[key]), id]);
      return updated.rows[0];
    });
    return success(result);
  } catch (error) { return handleError(error); }
}

export async function DELETE(_request, { params }) {
  try {
    const id = requestId((await params).id);
    const result = await transaction(async (client) => {
      const record = await findRequest(client, id, true);
      if (!["Open", "Rejected"].includes(record.status)) fail(409, "REMOVAL_NOT_ALLOWED", "Only Open or Rejected requests can be removed.");
      const updated = await client.query("UPDATE return_requests SET deleted_at = now(), updated_at = now() WHERE id = $1 RETURNING id, reference", [id]);
      return updated.rows[0];
    });
    return success(result);
  } catch (error) { return handleError(error); }
}

export const POST = () => methodNotAllowed("GET, HEAD, PATCH, DELETE, OPTIONS");
export const PUT = POST;
