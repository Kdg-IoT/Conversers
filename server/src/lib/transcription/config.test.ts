import { describe, expect, it } from "vitest";
import type { Database } from "@/types/database";
import { DEFAULT_TIMEOUT_MS, resolveAiConfig } from "./config";
import { createProvider } from "./index";
import { AiConfigError } from "./types";

type Row = Database["public"]["Tables"]["ai_config"]["Row"];

const kdgRow: Row = {
  id: "00000000-0000-4000-8000-000000000001",
  active: true,
  provider: "kdg",
  base_url: null,
  model: null,
  api_key_ref: "KDG_AI_API_KEY",
  options: {},
  updated_by: null,
  updated_at: "2026-12-18T12:00:00Z",
};

const kdgEnv = {
  KDG_AI_BASE_URL: "https://kdg.example/v1",
  KDG_AI_MODEL: "whisper-large-v3",
  KDG_AI_API_KEY: "key-123",
};

describe("resolveAiConfig", () => {
  it("takes endpoint, model and key for kdg from the environment", () => {
    expect(resolveAiConfig(kdgRow, kdgEnv)).toEqual({
      provider: "kdg",
      baseUrl: "https://kdg.example/v1",
      model: "whisper-large-v3",
      apiKey: "key-123",
      responseFormat: "verbose_json",
      timeoutMs: DEFAULT_TIMEOUT_MS,
    });
  });

  it("prefers values set in the ai_config row over the environment", () => {
    const row = { ...kdgRow, base_url: "https://other.example/v1", model: "whisper-1" };
    const config = resolveAiConfig(row, kdgEnv);
    expect(config.baseUrl).toBe("https://other.example/v1");
    expect(config.model).toBe("whisper-1");
  });

  it("names the missing env var when the kdg endpoint or model is not set", () => {
    expect(() => resolveAiConfig(kdgRow, { ...kdgEnv, KDG_AI_BASE_URL: "" })).toThrow(
      "set KDG_AI_BASE_URL",
    );
    expect(() => resolveAiConfig(kdgRow, { ...kdgEnv, KDG_AI_MODEL: undefined })).toThrow(
      "set KDG_AI_MODEL",
    );
  });

  it("needs the key env var that api_key_ref names", () => {
    expect(() => resolveAiConfig(kdgRow, { ...kdgEnv, KDG_AI_API_KEY: "" })).toThrow(
      "Missing KDG_AI_API_KEY",
    );
  });

  it("works without a key when api_key_ref is empty", () => {
    expect(resolveAiConfig({ ...kdgRow, api_key_ref: null }, kdgEnv).apiKey).toBeUndefined();
  });

  it("never reads an env var that does not end in _API_KEY", () => {
    const row = { ...kdgRow, api_key_ref: "SUPABASE_SERVICE_ROLE_KEY" };
    expect(() =>
      resolveAiConfig(row, { ...kdgEnv, SUPABASE_SERVICE_ROLE_KEY: "service" }),
    ).toThrow(AiConfigError);
  });

  it("has no env fallback for openai_compatible: the row must hold endpoint and model", () => {
    const row = { ...kdgRow, provider: "openai_compatible" as const };
    expect(() => resolveAiConfig(row, kdgEnv)).toThrow("set base_url in ai_config");
  });

  it("rejects an endpoint that is not http(s)", () => {
    expect(() => resolveAiConfig(kdgRow, { ...kdgEnv, KDG_AI_BASE_URL: "kdg.example" })).toThrow(
      "must start with http",
    );
  });

  it("reads options and rejects invalid ones", () => {
    const row = { ...kdgRow, options: { response_format: "json", timeout_ms: 60_000 } };
    expect(resolveAiConfig(row, kdgEnv)).toMatchObject({ responseFormat: "json", timeoutMs: 60_000 });
    expect(() =>
      resolveAiConfig({ ...kdgRow, options: { response_format: "srt" } }, kdgEnv),
    ).toThrow("options");
  });
});

describe("createProvider", () => {
  it("uses the OpenAI-compatible adapter for kdg", () => {
    expect(createProvider(resolveAiConfig(kdgRow, kdgEnv)).name).toBe("kdg");
  });

  it("refuses vertex until that adapter exists", () => {
    const config = resolveAiConfig({ ...kdgRow, provider: "vertex", base_url: "https://x", model: "m" }, kdgEnv);
    expect(() => createProvider(config)).toThrow("not built yet");
  });
});
