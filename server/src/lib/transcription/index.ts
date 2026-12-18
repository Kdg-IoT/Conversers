import type { SupabaseAdminClient } from "@/lib/supabase/admin";
import { resolveAiConfig, type ResolvedAiConfig } from "./config";
import { OpenAICompatibleProvider } from "./openai-compatible";
import { AiConfigError, type TranscriptionProvider } from "./types";

export type { Segment, TranscriptionProvider, TranscriptionResult } from "./types";
export { AiConfigError, TranscriptionError } from "./types";

/** The provider for a resolved configuration. */
export function createProvider(config: ResolvedAiConfig): TranscriptionProvider {
  switch (config.provider) {
    case "kdg":
    case "openai_compatible":
      return new OpenAICompatibleProvider({
        name: config.provider,
        baseUrl: config.baseUrl,
        model: config.model,
        apiKey: config.apiKey,
        responseFormat: config.responseFormat,
        timeoutMs: config.timeoutMs,
      });
    case "vertex":
      throw new AiConfigError("The vertex provider is not built yet (milestone 8)");
  }
}

/** The provider from the active ai_config row (CLAUDE.md rule 3). Needs the service role. */
export async function getActiveProvider(db: SupabaseAdminClient): Promise<TranscriptionProvider> {
  const { data, error } = await db.from("ai_config").select("*").eq("active", true).maybeSingle();
  if (error) throw new AiConfigError(`Could not read ai_config: ${error.message}`);
  if (!data) throw new AiConfigError("No active row in ai_config");
  return createProvider(resolveAiConfig(data));
}
