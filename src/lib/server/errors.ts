import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";

/** An error with an HTTP status that API handlers turn into a JSON response. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function jsonError(status: number, message: string, details?: unknown) {
  return NextResponse.json({ error: { message, ...(details ? { details } : {}) } }, { status });
}

/** Wrap a route handler body: ApiError/ZodError → 4xx JSON, anything else → logged 500. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    // Let Next.js handle its own control-flow signals (prerender bail-out, redirect, notFound).
    unstable_rethrow(err);
    if (err instanceof ApiError) return jsonError(err.status, err.message, err.details);
    if (err instanceof ZodError) {
      return jsonError(400, "Invalid request", err.issues.map((i) => ({ path: i.path.join("."), message: i.message })));
    }
    console.error("[api] Unhandled error", err);
    return jsonError(500, "Internal server error");
  }
}

export async function readJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    const text = await req.text();
    body = text ? JSON.parse(text) : {};
  } catch {
    throw new ApiError(400, "Request body must be valid JSON");
  }
  return schema.parse(body);
}
