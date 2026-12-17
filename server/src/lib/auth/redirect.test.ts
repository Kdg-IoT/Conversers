import { describe, expect, it } from "vitest";
import { safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it.each(["/", "/link/ABCD2345", "/recordings?page=2"])("keeps %s", (path) => {
    expect(safeNextPath(path)).toBe(path);
  });

  it.each([
    undefined,
    null,
    "",
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "/\t/evil.com",
    "javascript:alert(1)",
    "/login",
    "/login?next=/x",
  ])("falls back to / for %j", (next) => {
    expect(safeNextPath(next)).toBe("/");
  });
});
