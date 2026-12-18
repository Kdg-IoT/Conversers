import { z } from "zod";
import { toLanguageCode } from "./language";
import {
  TranscriptionError,
  type Segment,
  type TranscriptionInput,
  type TranscriptionProvider,
  type TranscriptionResult,
} from "./types";

/**
 * Any service that offers OpenAI's speech-to-text API:
 *   POST {baseUrl}/audio/transcriptions   (multipart: file, model, response_format)
 * Used for KDG AI. Plain fetch, no SDK (CLAUDE.md rule 3).
 */
export type OpenAICompatibleConfig = {
  /** Stored in transcripts.provider. */
  name: string;
  /** Up to and including the API version, e.g. "https://ai.example.com/v1". */
  baseUrl: string;
  model: string;
  /** Sent as "Authorization: Bearer <key>". Leave empty for services without a key. */
  apiKey?: string;
  /**
   * "verbose_json" also returns the detected language and segments. Use "json"
   * for services that only support the plain format.
   */
  responseFormat: "verbose_json" | "json";
  timeoutMs: number;
  /** For tests. */
  fetch?: typeof fetch;
};

const responseSchema = z.object({
  text: z.string(),
  language: z.string().optional(),
  segments: z
    .array(z.object({ start: z.number(), end: z.number(), text: z.string() }))
    .optional(),
});

/** Keeps logged error details short. */
const MAX_ERROR_DETAIL = 200;

export class OpenAICompatibleProvider implements TranscriptionProvider {
  readonly name: string;

  constructor(private readonly config: OpenAICompatibleConfig) {
    this.name = config.name;
  }

  async transcribe(input: TranscriptionInput): Promise<TranscriptionResult> {
    const { baseUrl, model, apiKey, responseFormat, timeoutMs } = this.config;
    const fetchFn = this.config.fetch ?? fetch;

    const form = new FormData();
    form.append("file", new Blob([input.audio], { type: input.contentType }), "recording.wav");
    form.append("model", model);
    form.append("response_format", responseFormat);
    if (input.languageHint) form.append("language", input.languageHint);

    const url = `${baseUrl.replace(/\/+$/, "")}/audio/transcriptions`;

    let response: Response;
    try {
      response = await fetchFn(url, {
        method: "POST",
        headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
        body: form,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const reason =
        error instanceof Error && error.name === "TimeoutError"
          ? `no answer within ${timeoutMs / 1000} s`
          : String(error instanceof Error ? error.message : error);
      throw new TranscriptionError(`Transcription request failed: ${reason}`);
    }

    if (!response.ok) {
      // The service's own explanation goes to the server log only: the error
      // message ends up in recordings.error, which students and teachers can read.
      const detail = (await response.text().catch(() => "")).slice(0, MAX_ERROR_DETAIL);
      console.error(`Transcription service answered ${response.status}: ${detail}`);
      throw new TranscriptionError(`Transcription service answered ${response.status}`);
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new TranscriptionError("Transcription service did not answer with JSON");
    }

    const parsed = responseSchema.safeParse(body);
    if (!parsed.success) {
      throw new TranscriptionError("Transcription service answered in an unexpected format");
    }

    const segments: Segment[] | undefined = parsed.data.segments?.map((s) => ({
      start: s.start,
      end: s.end,
      text: s.text.trim(),
    }));

    return {
      text: parsed.data.text.trim(),
      segments,
      language: toLanguageCode(parsed.data.language),
      model,
    };
  }
}
