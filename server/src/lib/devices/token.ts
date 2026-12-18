// No "@/..." imports: scripts/create-device.ts imports this file directly.
import { createHash, randomBytes } from "node:crypto";

const TOKEN_PREFIX = "rdt_";
const TOKEN_PATTERN = /^rdt_[A-Za-z0-9_-]{43}$/;

/**
 * A new device token: "rdt_" + 32 random bytes (base64url). Shown once when
 * the device is created and flashed into the firmware; only the hash is stored.
 */
export function generateDeviceToken(): string {
  return TOKEN_PREFIX + randomBytes(32).toString("base64url");
}

/**
 * SHA-256 hex of the token. A fast hash is fine here: the token is 256 random
 * bits, so it can't be guessed from the hash (unlike a password).
 */
export function hashDeviceToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** The token from an `Authorization: Bearer <token>` header, or null. */
export function parseBearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  if (!match) return null;
  const token = match[1];
  return TOKEN_PATTERN.test(token) ? token : null;
}
