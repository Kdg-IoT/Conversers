import { describe, expect, it } from "vitest";
import { generateDeviceToken, hashDeviceToken, parseBearerToken } from "./token";

describe("device tokens", () => {
  it("generates unique tokens with the rdt_ prefix", () => {
    const a = generateDeviceToken();
    const b = generateDeviceToken();
    expect(a).toMatch(/^rdt_[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });

  it("hashes to 64 hex chars, deterministically", () => {
    const token = generateDeviceToken();
    expect(hashDeviceToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashDeviceToken(token)).toBe(hashDeviceToken(token));
    expect(hashDeviceToken(token)).not.toBe(hashDeviceToken(generateDeviceToken()));
  });
});

describe("parseBearerToken", () => {
  const token = generateDeviceToken();

  it("reads a bearer token", () => {
    expect(parseBearerToken(`Bearer ${token}`)).toBe(token);
    expect(parseBearerToken(`bearer ${token}`)).toBe(token);
  });

  it.each([
    null,
    "",
    token,
    `Basic ${token}`,
    "Bearer ",
    "Bearer not-a-device-token",
    `Bearer ${token} extra`,
  ])("rejects %j", (header) => {
    expect(parseBearerToken(header)).toBeNull();
  });
});
