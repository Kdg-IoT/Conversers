import type { TranscriptionProvider } from "@/lib/transcription";
import type { ProcessingStore } from "./store";

export type ProcessResult =
  | { status: "done" }
  | { status: "failed"; error: string }
  /** Not processed now: already busy or done, no attempts left, or no audio. */
  | { status: "skipped" }
  /** The provider settings are incomplete. The recording keeps waiting and uses no attempt. */
  | { status: "not_configured"; error: string };

/** Keeps recordings.error readable. */
const MAX_ERROR_LENGTH = 500;

/**
 * Transcribes one recording (docs/SPEC.md §1 step 6):
 *   claim → download audio → transcribe → save transcript → delete audio → done.
 *
 * On any error the recording becomes "failed" with the reason; the retry cron
 * tries again while it has attempts left. Transcript text is never logged
 * (CLAUDE.md rule 6).
 */
export async function processRecording(
  recordingId: string,
  store: ProcessingStore,
  getProvider: () => Promise<TranscriptionProvider>,
): Promise<ProcessResult> {
  // Check the settings before claiming, so a missing endpoint or key costs no attempt.
  let provider: TranscriptionProvider;
  try {
    provider = await getProvider();
  } catch (error) {
    const message = errorMessage(error);
    console.error(`Transcription is not configured: ${message}`);
    return { status: "not_configured", error: message };
  }

  const recording = await store.claim(recordingId);
  if (!recording) return { status: "skipped" };

  try {
    // An earlier run may have saved the transcript and then stopped before it
    // could mark the recording done (and possibly after deleting the audio).
    // Don't transcribe again: just finish.
    if (await store.hasTranscript(recording.id)) {
      const audioDeleted = await store.deleteAudio(recording.storagePath);
      await store.markDone(recording.id, { audioDeleted });
      return { status: "done" };
    }

    // KDG AI doesn't detect the language (it assumes Dutch), so we send the
    // user's language from their profile (docs/DECISIONS.md #35).
    const language = await store.getUserLanguage(recording.userId);
    const audio = await store.downloadAudio(recording.storagePath);
    const result = await provider.transcribe({
      audio,
      contentType: recording.contentType,
      languageHint: language,
    });

    await store.saveTranscript({
      recordingId: recording.id,
      schoolId: recording.schoolId,
      text: result.text,
      segments: result.segments ?? null,
      provider: provider.name,
      model: result.model,
    });

    // GDPR (CLAUDE.md rule 6): the audio goes as soon as the transcript is safe.
    const audioDeleted = await store.deleteAudio(recording.storagePath);
    await store.markDone(recording.id, {
      detectedLanguage: result.language ?? language,
      audioDeleted,
    });

    // Milestone 5: send the transcript.ready webhook here.
    return { status: "done" };
  } catch (error) {
    const message = errorMessage(error);
    console.error(`Processing recording ${recording.id} failed: ${message}`);
    await store.markFailed(recording.id, message);
    return { status: "failed", error: message };
  }
}

function errorMessage(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, MAX_ERROR_LENGTH);
}
