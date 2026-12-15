import { describe, expect, it } from "vitest";
import { signInSchema, usernameSchema } from "./schemas";

describe("usernameSchema", () => {
  it("trims and lowercases", () => {
    expect(usernameSchema.parse("  Jan.Peeters ")).toBe("jan.peeters");
  });

  it.each(["jan", "jan.peeters", "jan_p-2", "a1b"])("accepts %s", (name) => {
    expect(usernameSchema.safeParse(name).success).toBe(true);
  });

  it.each([
    ["too short", "ab"],
    ["too long", "a".repeat(33)],
    ["contains @", "jan@school.be"],
    ["contains space", "jan peeters"],
    ["starts with dot", ".jan"],
    ["ends with dash", "jan-"],
  ])("rejects %s", (_label, name) => {
    expect(usernameSchema.safeParse(name).success).toBe(false);
  });
});

describe("signInSchema", () => {
  it("accepts a valid username and password", () => {
    const result = signInSchema.safeParse({
      username: "Jan.Peeters",
      password: "secret",
    });
    expect(result.success).toBe(true);
    expect(result.data?.username).toBe("jan.peeters");
  });

  it("rejects an empty password", () => {
    expect(
      signInSchema.safeParse({ username: "jan", password: "" }).success,
    ).toBe(false);
  });

  it("rejects missing fields", () => {
    expect(signInSchema.safeParse({}).success).toBe(false);
  });
});
