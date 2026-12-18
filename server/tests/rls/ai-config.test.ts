import { describe, expect, it } from "vitest";
import { anon, as, service } from "./clients";
import { expectRefused } from "./expect";

describe("ai_config", () => {
  it("has exactly one active row (KDG AI to start with)", async () => {
    const { data, error } = await service().from("ai_config").select("provider").eq("active", true);
    expect(error).toBeNull();
    expect(data).toEqual([{ provider: "kdg" }]);
  });

  it("nobody reads it via the API, not even an admin", async () => {
    expectRefused(await as("admin.a").from("ai_config").select("id"));
    expectRefused(await as("teacher.a1").from("ai_config").select("id"));
    expectRefused(await as("student.a1").from("ai_config").select("id"));
    expectRefused(await anon().from("ai_config").select("id"));
  });

  it("nobody changes it via the API", async () => {
    expectRefused(
      await as("admin.a").from("ai_config").update({ base_url: "https://evil.example" }).eq("active", true),
    );
    expectRefused(
      await as("admin.a").from("ai_config").insert({ provider: "openai_compatible", active: false }),
    );
  });

  it("refuses a key reference to an env var that is not an API key", async () => {
    const { error } = await service()
      .from("ai_config")
      .insert({ provider: "openai_compatible", api_key_ref: "SUPABASE_SERVICE_ROLE_KEY" });
    expect(error?.code).toBe("23514"); // check_violation
  });

  it("allows only one active row", async () => {
    const { error } = await service()
      .from("ai_config")
      .insert({ provider: "openai_compatible", active: true });
    expect(error?.code).toBe("23505"); // unique_violation
  });
});
