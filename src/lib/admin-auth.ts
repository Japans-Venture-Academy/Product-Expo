import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Admin session: a cookie holding an HMAC derived from ADMIN_PASSWORD. Nobody
// can forge it without the password, and changing the password logs everyone
// out. Server actions are public POST endpoints, so every admin action calls
// isAdmin() itself; protecting the /admin page alone would not be enough.

export const ADMIN_COOKIE = "jva_admin";

function hmac(value: string, key: string): Buffer {
  return createHmac("sha256", key).update(value).digest();
}

function sessionToken(): string | null {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return null;
  return hmac("jva-admin-session-v1", password).toString("base64url");
}

// Compare HMACs (fixed length) rather than raw strings so timingSafeEqual works
// for any input length and the comparison leaks no timing information.
function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(hmac(a, "compare"), hmac(b, "compare"));
}

export function passwordMatches(input: unknown): boolean {
  const password = process.env.ADMIN_PASSWORD;
  return typeof input === "string" && !!password && safeEqual(input, password);
}

export async function isAdmin(): Promise<boolean> {
  const expected = sessionToken();
  const actual = (await cookies()).get(ADMIN_COOKIE)?.value;
  return !!expected && !!actual && safeEqual(actual, expected);
}

export async function startAdminSession(): Promise<void> {
  (await cookies()).set(ADMIN_COOKIE, sessionToken()!, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
}

export async function endAdminSession(): Promise<void> {
  (await cookies()).delete(ADMIN_COOKIE);
}
