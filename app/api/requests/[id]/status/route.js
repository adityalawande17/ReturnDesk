import { transaction } from "@/lib/db";
import { handleError, methodNotAllowed, readBody, requestId, success } from "@/lib/api";
import { findRequest, validateTransition } from "@/lib/requests";

export async function PATCH(request, { params }) {
  try {
    const id = requestId((await params).id);
    const body = await readBody(request);
    const result = await transaction(async (client) => {
      const record = await findRequest(client, id, true);
      const change = validateTransition(record.status, body);
      const updated = change.status === "Approved"
        ? await client.query("UPDATE return_requests SET status = $1, resolution = $2, refund_amount = $3, updated_at = now() WHERE id = $4 RETURNING *", [change.status, change.resolution, change.refund_amount, id])
        : await client.query("UPDATE return_requests SET status = $1, updated_at = now() WHERE id = $2 RETURNING *", [change.status, id]);
      return updated.rows[0];
    });
    return success(result);
  } catch (error) { return handleError(error); }
}

export const GET = () => methodNotAllowed("PATCH, OPTIONS");
export const POST = GET;
export const PUT = GET;
export const DELETE = GET;
