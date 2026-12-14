import { timingSafeEqual } from "node:crypto";
import { ApiError } from "./errors";

/** Bearer-token check for admin endpoints. Disabled unless ADMIN_TOKEN is set. */
export function requireAdmin(req: Request) {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected || expected.length < 16) throw new ApiError(503, "Admin API is disabled. Set ADMIN_TOKEN (16+ characters) to enable it.");
  const header = req.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new ApiError(401, "Invalid admin token");
}
