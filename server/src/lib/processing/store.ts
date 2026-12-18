import type { SupabaseAdminClient } from "@/lib/supabase/admin";
import type { Segment } from "@/lib/transcription";
import type { Json } from "@/types/database";

/**
 * The database and storage steps of processing a recording. The pipeline only
 * talks to this interface, so its tests can use an in-memory version.
 */
export interface ProcessingStore {
  /** Moves the recording to "processing" if it may run now; null if not (see the migration). */
  claim(recordingId: string): Promise<ClaimedRecording | null>;
  /** True when an earlier run already saved the transcript. */
  hasTranscript(recordingId: string): Promise<boolean>;
  /** The language the user speaks ("nl", "fr" or "en"): KDG AI can't detect it. */
  getUserLanguage(userId: string): Promise<string>;
  downloadAudio(storagePath: string): Promise<ArrayBuffer>;
  saveTranscript(transcript: NewTranscript): Promise<void>;
  /** True when the audio file is gone afterwards. */
  deleteAudio(storagePath: string): Promise<boolean>;
  /** detectedLanguage undefined: keep what is stored. */
  markDone(
    recordingId: string,
    result: { detectedLanguage?: string | null; audioDeleted: boolean },
  ): Promise<void>;
  markFailed(recordingId: string, error: string): Promise<void>;
}

export type ClaimedRecording = {
  id: string;
  schoolId: string;
  userId: string;
  storagePath: string;
  contentType: string;
};

export type NewTranscript = {
  recordingId: string;
  schoolId: string;
  text: string;
  segments: Segment[] | null;
  provider: string;
  model: string;
};

/** Attempts per recording, the first run included. */
export const MAX_ATTEMPTS = 3;

/** A run that is still "processing" after this long has died (timeout, crash) and may start again. */
export const STALE_PROCESSING_S = 15 * 60;

export const RECORDINGS_BUCKET = "recordings";

/** The real store: Supabase with the service role. */
export function createSupabaseProcessingStore(db: SupabaseAdminClient): ProcessingStore {
  const bucket = () => db.storage.from(RECORDINGS_BUCKET);

  return {
    async claim(recordingId) {
      const { data, error } = await db.rpc("claim_recording_for_processing", {
        p_recording_id: recordingId,
        p_max_attempts: MAX_ATTEMPTS,
        p_stale_after_s: STALE_PROCESSING_S,
      });
      if (error) throw new Error(`Could not claim the recording: ${error.message}`);
      const row = data?.[0];
      if (!row?.storage_path) return null;
      return {
        id: row.id,
        schoolId: row.school_id,
        userId: row.user_id,
        storagePath: row.storage_path,
        contentType: row.content_type,
      };
    },

    async hasTranscript(recordingId) {
      const { data, error } = await db
        .from("transcripts")
        .select("id")
        .eq("recording_id", recordingId)
        .maybeSingle();
      if (error) throw new Error(`Could not look up the transcript: ${error.message}`);
      return data !== null;
    },

    async getUserLanguage(userId) {
      const { data, error } = await db
        .from("profiles")
        .select("language")
        .eq("id", userId)
        .single();
      if (error) throw new Error(`Could not read the user's language: ${error.message}`);
      return data.language;
    },

    async downloadAudio(storagePath) {
      const { data, error } = await bucket().download(storagePath);
      if (error || !data) {
        throw new Error(`Could not download the audio: ${error?.message ?? "no data"}`);
      }
      return data.arrayBuffer();
    },

    async saveTranscript(t) {
      // Upsert: a retry after a half-finished run overwrites the earlier transcript.
      const { error } = await db.from("transcripts").upsert(
        {
          recording_id: t.recordingId,
          school_id: t.schoolId,
          text: t.text,
          segments: t.segments as Json,
          provider: t.provider,
          model: t.model,
        },
        { onConflict: "recording_id" },
      );
      if (error) throw new Error(`Could not save the transcript: ${error.message}`);
    },

    async deleteAudio(storagePath) {
      const { error } = await bucket().remove([storagePath]);
      return !error;
    },

    async markDone(recordingId, { detectedLanguage, audioDeleted }) {
      const { error } = await db
        .from("recordings")
        .update({
          status: "done",
          ...(detectedLanguage !== undefined ? { detected_language: detectedLanguage } : {}),
          processing_started_at: null,
          // Keep the path if deleting failed, so the retry cron can delete the file later.
          ...(audioDeleted ? { storage_path: null } : {}),
        })
        .eq("id", recordingId);
      if (error) throw new Error(`Could not mark the recording done: ${error.message}`);
    },

    async markFailed(recordingId, message) {
      const { error } = await db
        .from("recordings")
        .update({ status: "failed", error: message, processing_started_at: null })
        .eq("id", recordingId);
      if (error) throw new Error(`Could not mark the recording failed: ${error.message}`);
    },
  };
}
