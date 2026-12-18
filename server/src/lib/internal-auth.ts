import { createHash, timingSafeEqual } from "node:crypto";

/**
 * True when the request carries "Authorization: Bearer <secret>". Compares in
 * constant time, so the secret can't be guessed from response times.
 */
export function hasBearerSecret(request: Request, secret: string | null): boolean {
  if (!secret) return false;
  const match = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization")?.trim() ?? "");
  if (!match) return false;
  // Hash both sides: timingSafeEqual needs equal lengths.
  const given = createHash("sha256").update(match[1]).digest();
  const expected = createHash("sha256").update(secret).digest();
  return timingSafeEqual(given, expected);
}
