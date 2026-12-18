import { z } from "zod";
import type { Database } from "@/types/database";
import { AiConfigError } from "./types";

type AiConfigRow = Database["public"]["Tables"]["ai_config"]["Row"];
export type AiProviderName = Database["public"]["Enums"]["ai_provider"];

/** Everything a provider needs, with the API key looked up from the environment. */
export type ResolvedAiConfig = {
  provider: AiProviderName;
  baseUrl: string;
  model: string;
  apiKey?: string;
  responseFormat: "verbose_json" | "json";
  timeoutMs: number;
};

/** Vercel functions stop after 300 s; leave time to save the transcript. */
export const DEFAULT_TIMEOUT_MS = 240_000;

const optionsSchema = z.object({
  response_format: z.enum(["verbose_json", "json"]).default("verbose_json"),
  timeout_ms: z.int().min(1_000).max(DEFAULT_TIMEOUT_MS).default(DEFAULT_TIMEOUT_MS),
});

/** Same rule as the check on ai_config.api_key_ref: only names ending in _API_KEY. */
const API_KEY_REF = /^[A-Z][A-Z0-9_]*_API_KEY$/;

/**
 * Env vars used when the ai_config row leaves base_url or model empty.
 * Only KDG AI has them: put its endpoint and model in .env.local.
 */
const ENV_FALLBACK: Partial<Record<AiProviderName, { baseUrl: string; model: string }>> = {
  kdg: { baseUrl: "KDG_AI_BASE_URL", model: "KDG_AI_MODEL" },
};

type Env = Record<string, string | undefined>;

/** Combines the active ai_config row with the server environment. */
export function resolveAiConfig(row: AiConfigRow, env: Env = process.env): ResolvedAiConfig {
  const fallback = ENV_FALLBACK[row.provider];

  const baseUrl = row.base_url || (fallback && env[fallback.baseUrl]);
  if (!baseUrl) {
    throw new AiConfigError(
      fallback
        ? `No endpoint for ${row.provider}: set ${fallback.baseUrl} in the server environment`
        : `No endpoint for ${row.provider}: set base_url in ai_config`,
    );
  }
  if (!/^https?:\/\//.test(baseUrl)) {
    throw new AiConfigError(`The endpoint for ${row.provider} must start with http:// or https://`);
  }

  const model = row.model || (fallback && env[fallback.model]);
  if (!model) {
    throw new AiConfigError(
      fallback
        ? `No model for ${row.provider}: set ${fallback.model} in the server environment`
        : `No model for ${row.provider}: set model in ai_config`,
    );
  }

  let apiKey: string | undefined;
  if (row.api_key_ref) {
    if (!API_KEY_REF.test(row.api_key_ref)) {
      throw new AiConfigError("ai_config.api_key_ref must be an env var name ending in _API_KEY");
    }
    apiKey = env[row.api_key_ref];
    if (!apiKey) {
      throw new AiConfigError(`Missing ${row.api_key_ref} in the server environment`);
    }
  }

  const options = optionsSchema.safeParse(row.options ?? {});
  if (!options.success) {
    throw new AiConfigError("ai_config.options has an invalid value");
  }

  return {
    provider: row.provider,
    baseUrl,
    model,
    apiKey,
    responseFormat: options.data.response_format,
    timeoutMs: options.data.timeout_ms,
  };
}
