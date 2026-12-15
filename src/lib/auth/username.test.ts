import { describe, expect, it } from "vitest";
import { emailToUsername, usernameToEmail } from "./username";

describe("username <-> internal email", () => {
  it("round-trips", () => {
    expect(emailToUsername(usernameToEmail("jan.peeters"))).toBe("jan.peeters");
  });

  it("uses the reserved .invalid domain", () => {
    expect(usernameToEmail("jan")).toBe("jan@users.roomi.invalid");
  });

  it("returns null for real emails and missing values", () => {
    expect(emailToUsername("jan@school.be")).toBeNull();
    expect(emailToUsername(null)).toBeNull();
    expect(emailToUsername(undefined)).toBeNull();
  });
});
