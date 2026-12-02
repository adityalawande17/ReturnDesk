import { NextResponse } from "next/server";

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function fail(status, code, message) { throw new ApiError(status, code, message); }

export async function readBody(request) {
  let body;
  try { body = await request.json(); } catch { fail(400, "INVALID_JSON", "Provide a valid JSON object."); }
  if (!body || typeof body !== "object" || Array.isArray(body)) fail(400, "INVALID_BODY", "Provide a JSON object.");
  return body;
}

export function success(data, status = 200) { return NextResponse.json({ data }, { status }); }

export function methodNotAllowed(allow) {
  return NextResponse.json({ error: { code: "METHOD_NOT_ALLOWED", message: "This method is not supported for this resource." } }, { status: 405, headers: { Allow: allow } });
}

export function handleError(error) {
  if (error instanceof ApiError) return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
  if (error.code === "23505" && error.constraint === "return_requests_one_live_item") {
    return NextResponse.json({ error: { code: "LIVE_REQUEST_EXISTS", message: "A live request already exists for this order and item." } }, { status: 409 });
  }
  console.error("Request failed:", error);
  return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred." } }, { status: 500 });
}

export function requestId(id) {
  if (!/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n) fail(400, "INVALID_ID", "Request ID must be a positive integer.");
  return id;
}
