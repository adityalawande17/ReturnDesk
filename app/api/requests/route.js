import { pool } from "@/lib/db";
import { fail, handleError, methodNotAllowed, readBody, success } from "@/lib/api";
import { reasons, validateDetails } from "@/lib/requests";

export async function GET(request) {
  try {
    const params = new URL(request.url).searchParams;
    const allowed = ["search", "status", "reason", "sort", "page", "pageSize"];
    for (const key of params.keys()) if (!allowed.includes(key) || params.getAll(key).length > 1) fail(400, "INVALID_QUERY", `Invalid query parameter: ${key}.`);
    const search = (params.get("search") || "").trim();
    const status = params.get("status") || "";
    const reason = params.get("reason") || "";
    const sort = params.get("sort") || "newest";
    const sortOptions = { newest: "filtered.created_at DESC, filtered.id DESC", oldest: "filtered.created_at ASC, filtered.id ASC", customer: "filtered.customer_name ASC, filtered.id ASC", reference: "filtered.reference ASC, filtered.id ASC" };
    const numberParam = (key, fallback, max) => {
      const raw = params.get(key);
      if (raw === null) return fallback;
      if (!/^[1-9]\d*$/.test(raw) || Number(raw) > max) fail(400, "INVALID_QUERY", `${key} must be a positive integer no greater than ${max}.`);
      return Number(raw);
    };
    const page = numberParam("page", 1, 100000);
    const pageSize = numberParam("pageSize", 10, 100);
    if (search.length > 255) fail(400, "INVALID_QUERY", "Search must be at most 255 characters.");
    if (status && !["Open", "In Review", "Approved", "Rejected", "Completed"].includes(status)) fail(400, "INVALID_QUERY", "Invalid status.");
    if (reason && !reasons.includes(reason)) fail(400, "INVALID_QUERY", "Invalid reason.");
    if (!Object.hasOwn(sortOptions, sort)) fail(400, "INVALID_QUERY", "Invalid sort option.");
    const terms = ["deleted_at IS NULL"];
    const values = [];
    if (search) {
      values.push(`%${search.replace(/[\\%_]/g, "\\$&")}%`);
      terms.push(`(customer_name ILIKE $${values.length} OR customer_email ILIKE $${values.length} OR order_number ILIKE $${values.length} OR reference ILIKE $${values.length})`);
    }
    if (status) { values.push(status); terms.push(`status = $${values.length}`); }
    if (reason) { values.push(reason); terms.push(`reason = $${values.length}`); }
    values.push(pageSize, (page - 1) * pageSize);
    const result = await pool.query(`WITH filtered AS (SELECT * FROM return_requests WHERE ${terms.join(" AND ")}),
      page_rows AS (SELECT id::text, reference, customer_name, customer_email, order_number, item_name, quantity, reason, status, created_at, row_number() OVER (ORDER BY ${sortOptions[sort]}) AS row_position FROM filtered ORDER BY ${sortOptions[sort]} LIMIT $${values.length - 1} OFFSET $${values.length})
      SELECT COALESCE((SELECT json_agg(to_jsonb(page_rows) - 'row_position' ORDER BY row_position) FROM page_rows), '[]'::json) AS items, (SELECT count(*)::text FROM filtered) AS total`, values);
    return success({ items: result.rows[0].items, total: Number(result.rows[0].total), page, pageSize });
  } catch (error) { return handleError(error); }
}

export async function POST(request) {
  try {
    const data = validateDetails(await readBody(request));
    const keys = Object.keys(data);
    const result = await pool.query(`INSERT INTO return_requests (${keys.join(", ")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING *`, keys.map((key) => data[key]));
    return success(result.rows[0], 201);
  } catch (error) { return handleError(error); }
}

export const PUT = () => methodNotAllowed("GET, HEAD, POST, OPTIONS");
export const PATCH = PUT;
export const DELETE = PUT;
