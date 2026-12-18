import { describe, expect, it } from "vitest";
import { toLanguageCode } from "./language";

describe("toLanguageCode", () => {
  it.each([
    ["dutch", "nl"],
    ["Dutch", "nl"],
    ["english", "en"],
    ["french", "fr"],
    ["nl", "nl"],
    ["nl-BE", "nl"],
    ["FR", "fr"],
    ["german", "german"],
  ])("%s → %s", (input, expected) => {
    expect(toLanguageCode(input)).toBe(expected);
  });

  it("returns undefined for nothing", () => {
    expect(toLanguageCode(undefined)).toBeUndefined();
    expect(toLanguageCode("  ")).toBeUndefined();
  });
});
