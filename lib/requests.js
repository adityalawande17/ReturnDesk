import { fail } from "./api";

const fields = ["customer_name", "customer_email", "order_number", "item_identifier", "item_name", "quantity", "reason"];
export const reasons = ["Damaged", "Wrong Item", "Size Issue", "Not As Described", "Changed Mind"];
const transitions = { Open: ["In Review"], "In Review": ["Approved", "Rejected"], Approved: ["Completed"], Rejected: [], Completed: [] };

export function validateDetails(body, partial = false) {
  const unknown = Object.keys(body).filter((key) => !fields.includes(key));
  if (unknown.length) fail(400, "INVALID_FIELD", `Unknown or immutable field: ${unknown[0]}.`);
  if (partial && !Object.keys(body).length) fail(400, "INVALID_BODY", "Provide at least one detail to update.");
  const result = {};
  for (const field of fields) {
    if (!(field in body)) {
      if (!partial) fail(400, "VALIDATION_ERROR", `${field} is required.`);
      continue;
    }
    const value = body[field];
    if (field === "quantity") {
      if (!Number.isSafeInteger(value) || value < 1 || value > 2147483647) fail(400, "VALIDATION_ERROR", "quantity must be a positive integer.");
      result[field] = value;
    } else {
      if (typeof value !== "string" || !value.trim() || value.trim().length > 255) fail(400, "VALIDATION_ERROR", `${field} must be a non-empty string of at most 255 characters.`);
      result[field] = value.trim();
    }
  }
  if (result.reason && !reasons.includes(result.reason)) fail(400, "VALIDATION_ERROR", "reason is not one of the supported values.");
  if (result.customer_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.customer_email)) fail(400, "VALIDATION_ERROR", "customer_email must be a valid email address.");
  return result;
}

export function validateTransition(current, body) {
  for (const key of Object.keys(body)) if (!["status", "resolution", "refund_amount"].includes(key)) fail(400, "INVALID_FIELD", `Unknown field: ${key}.`);
  if (typeof body.status !== "string" || !Object.hasOwn(transitions, body.status)) fail(400, "VALIDATION_ERROR", "Provide a valid target status.");
  if (!transitions[current].includes(body.status)) fail(409, "INVALID_TRANSITION", `Cannot move a request from ${current} to ${body.status}.`);
  if (body.status !== "Approved") {
    if ("resolution" in body || "refund_amount" in body) fail(400, "VALIDATION_ERROR", "Resolution details are only accepted when approving.");
    return { status: body.status };
  }
  if (!["Refund", "Replacement", "Store Credit"].includes(body.resolution)) fail(400, "VALIDATION_ERROR", "Approval requires a valid resolution.");
  if (body.resolution === "Refund") {
    const value = body.refund_amount;
    if (!((typeof value === "string" || typeof value === "number") && /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(String(value)) && Number(value) > 0)) fail(400, "VALIDATION_ERROR", "Refund amount must be positive with at most two decimal places.");
    return { status: body.status, resolution: body.resolution, refund_amount: String(value) };
  }
  if (body.refund_amount != null) fail(400, "VALIDATION_ERROR", "Only refunds can have a refund amount.");
  return { status: body.status, resolution: body.resolution, refund_amount: null };
}

export async function findRequest(client, id, lock = false) {
  const result = await client.query(`SELECT * FROM return_requests WHERE id = $1 AND deleted_at IS NULL${lock ? " FOR UPDATE" : ""}`, [id]);
  if (!result.rows.length) fail(404, "NOT_FOUND", "Request not found.");
  return result.rows[0];
}
