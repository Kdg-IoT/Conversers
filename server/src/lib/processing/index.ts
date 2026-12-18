import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getActiveProvider } from "@/lib/transcription";
import { processRecording, type ProcessResult } from "./process-recording";
import { createSupabaseProcessingStore } from "./store";

export { processRecording, type ProcessResult } from "./process-recording";
export { runRetryJob, type RetrySummary } from "./retry";
export { createSupabaseProcessingStore, MAX_ATTEMPTS } from "./store";

/** Processes one recording with the real database, storage and active provider. */
export async function processRecordingNow(recordingId: string): Promise<ProcessResult> {
  const db = createSupabaseAdminClient();
  return processRecording(recordingId, createSupabaseProcessingStore(db), () =>
    getActiveProvider(db),
  );
}
