import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Anonymous ownership. The browser holds a random token in an httpOnly
 * cookie; the database stores only its SHA-256 hash on each build the browser
 * created. Possession of the cookie is what grants edit rights — anyone with
 * a build's link can view (and clone) it.
 */
export const OWNER_COOKIE = "spp_owner";
/** The build currently open in the builder. */
export const ACTIVE_COOKIE = "spp_active";

const TOKEN_RE = /^[A-Za-z0-9_-]{32,64}$/;
const YEAR = 60 * 60 * 24 * 365;

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Read-only: usable in Server Components. */
export async function getOwnerHash(): Promise<string | null> {
  const token = (await cookies()).get(OWNER_COOKIE)?.value;
  return token && TOKEN_RE.test(token) ? hashToken(token) : null;
}

/** Issues an owner token if the browser has none. Route Handlers / Server Actions only. */
export async function ensureOwnerHash(): Promise<string> {
  const store = await cookies();
  let token = store.get(OWNER_COOKIE)?.value;
  if (!token || !TOKEN_RE.test(token)) {
    token = randomBytes(32).toString("base64url");
    store.set(OWNER_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: YEAR,
    });
  }
  return hashToken(token);
}

export async function getActiveBuildId(): Promise<string | null> {
  const id = (await cookies()).get(ACTIVE_COOKIE)?.value;
  return id && /^[A-Za-z0-9-]{4,40}$/.test(id) ? id : null;
}

export async function setActiveBuildId(id: string | null) {
  const store = await cookies();
  if (id) store.set(ACTIVE_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: YEAR });
  else store.delete(ACTIVE_COOKIE);
}

const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
/** Short, unambiguous, URL-safe build id (10 chars ≈ 57 bits). */
export function newBuildId(): string {
  const bytes = randomBytes(10);
  let id = "";
  for (const b of bytes) id += ALPHABET[b % ALPHABET.length];
  return id;
}
