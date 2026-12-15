import { describe, expect, it } from "vitest";
import { signInSchema } from "./schemas";

describe("signInSchema", () => {
  it("accepts a valid email and password and normalises the email", () => {
    const result = signInSchema.safeParse({
      email: "  Student@Example.COM ",
      password: "secret",
    });
    expect(result.success).toBe(true);
    expect(result.data?.email).toBe("student@example.com");
  });

  it("rejects an invalid email", () => {
    expect(
      signInSchema.safeParse({ email: "not-an-email", password: "x" }).success,
    ).toBe(false);
  });

  it("rejects an empty password", () => {
    expect(
      signInSchema.safeParse({ email: "a@b.be", password: "" }).success,
    ).toBe(false);
  });

  it("rejects missing fields", () => {
    expect(signInSchema.safeParse({}).success).toBe(false);
  });
});
