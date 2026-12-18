import { describe, expect, it } from "vitest";
import { hasBearerSecret } from "./internal-auth";

const SECRET = "0123456789abcdef0123456789abcdef";

function request(authorization?: string) {
  return new Request("http://x/api/process", {
    method: "POST",
    headers: authorization ? { authorization } : {},
  });
}

describe("hasBearerSecret", () => {
  it("accepts the right secret", () => {
    expect(hasBearerSecret(request(`Bearer ${SECRET}`), SECRET)).toBe(true);
  });

  it.each([undefined, "Bearer wrong", `Basic ${SECRET}`, SECRET, "Bearer "])(
    "refuses %s",
    (header) => {
      expect(hasBearerSecret(request(header), SECRET)).toBe(false);
    },
  );

  it("refuses everything when no secret is configured", () => {
    expect(hasBearerSecret(request("Bearer anything"), null)).toBe(false);
  });
});
