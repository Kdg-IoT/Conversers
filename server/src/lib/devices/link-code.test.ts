import { describe, expect, it } from "vitest";
import { generateLinkCode, linkCodeSchema } from "./link-code";

describe("link codes", () => {
  it("generates 8 chars without look-alike characters", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateLinkCode();
      expect(code).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
      expect(linkCodeSchema.parse(code)).toBe(code);
    }
  });

  it("normalises case and whitespace", () => {
    expect(linkCodeSchema.parse("  abcd2345 ")).toBe("ABCD2345");
  });

  it.each(["ABCD234", "ABCD23456", "ABCD234O", "ABCD2341", "ABCD-234"])(
    "rejects %s",
    (code) => {
      expect(linkCodeSchema.safeParse(code).success).toBe(false);
    },
  );
});
