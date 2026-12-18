/**
 * Speech-to-text behind one interface (CLAUDE.md rule 3, docs/SPEC.md §5).
 * Code outside src/lib/transcription only uses these types and
 * getActiveProvider(); it never talks to a provider directly.
 */

/** A piece of the transcript with its position in the audio, in seconds. */
export type Segment = {
  start: number;
  end: number;
  text: string;
};

export type TranscriptionInput = {
  audio: ArrayBuffer;
  contentType: string;
  /** ISO 639-1 code ("nl", "fr", "en"). Leave empty to let the provider detect the language. */
  languageHint?: string;
};

export type TranscriptionResult = {
  text: string;
  segments?: Segment[];
  /** ISO 639-1 code when the provider reports the language it detected. */
  language?: string;
  /** The model that produced the transcript, as stored in transcripts.model. */
  model: string;
};

export interface TranscriptionProvider {
  /** Stored in transcripts.provider, e.g. "kdg". */
  readonly name: string;
  transcribe(input: TranscriptionInput): Promise<TranscriptionResult>;
}

/** The provider could not transcribe (network, HTTP error, unexpected answer). */
export class TranscriptionError extends Error {
  override name = "TranscriptionError";
}

/** ai_config or the server environment is missing something the provider needs. */
export class AiConfigError extends Error {
  override name = "AiConfigError";
}
