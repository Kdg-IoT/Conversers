import { UPLOAD_URL_TTL_MS } from "@/lib/devices/api";
import type { SupabaseAdminClient } from "@/lib/supabase/admin";
import type { TranscriptionProvider } from "@/lib/transcription";
import { DEFAULT_TIMEOUT_MS } from "@/lib/transcription/config";
import { processRecording, type ProcessResult } from "./process-recording";
import {
  MAX_ATTEMPTS,
  RECORDINGS_BUCKET,
  STALE_PROCESSING_S,
  type ProcessingStore,
} from "./store";

/**
 * The retry cron (docs/SPEC.md §1 step 7):
 *   1. Remove abandoned uploads (pending_upload long after the upload URL expired).
 *   2. Mark recordings failed whose LAST attempt died halfway (no attempt left to retry).
 *   3. Delete audio that stayed behind on finished recordings.
 *   4. Process recordings that wait, failed with attempts left, or got stuck.
 */

/** Upload URLs last 2 h; after one more hour the device has surely given up. */
const ABANDONED_AFTER_MS = UPLOAD_URL_TTL_MS + 60 * 60 * 1000;

/**
 * A file that was uploaded but never completed is kept a week: the device may
 * still call complete (after losing Wi-Fi, for example).
 */
const ABANDONED_WITH_FILE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

/** Recordings looked at per run, per kind. */
const BATCH_SIZE = 20;

/** Transcriptions running at the same time. */
const PARALLEL = 3;

/** Start more work only if it can finish before the function is stopped. */
const TIME_NEEDED_PER_ROUND_MS = DEFAULT_TIMEOUT_MS + 30_000;

export type RetrySummary = {
  abandonedUploadsRemoved: number;
  lastAttemptsMarkedFailed: number;
  leftoverAudioDeleted: number;
  processed: Record<ProcessResult["status"], number>;
  /** Recordings that still wait because time ran out (or settings are missing). */
  postponed: number;
};

export async function runRetryJob(
  db: SupabaseAdminClient,
  store: ProcessingStore,
  getProvider: () => Promise<TranscriptionProvider>,
  deadline: number,
): Promise<RetrySummary> {
  const summary: RetrySummary = {
    abandonedUploadsRemoved: await removeAbandonedUploads(db),
    lastAttemptsMarkedFailed: await failDeadLastAttempts(db),
    leftoverAudioDeleted: await deleteLeftoverAudio(db),
    processed: { done: 0, failed: 0, skipped: 0, not_configured: 0 },
    postponed: 0,
  };

  const ids = await findRecordingsToProcess(db);
  for (let start = 0; start < ids.length; start += PARALLEL) {
    if (Date.now() + TIME_NEEDED_PER_ROUND_MS > deadline) {
      summary.postponed = ids.length - start;
      break;
    }

    const round = ids.slice(start, start + PARALLEL);
    const results = await Promise.all(round.map((id) => processSafely(id, store, getProvider)));
    for (const result of results) summary.processed[result.status]++;

    if (results.some((r) => r.status === "not_configured")) {
      // Same for every recording: let the rest wait until the settings are fixed.
      summary.postponed = ids.length - start - round.length;
      break;
    }
  }

  return summary;
}

/** One broken recording (or a database hiccup) must not stop the rest of the run. */
async function processSafely(
  id: string,
  store: ProcessingStore,
  getProvider: () => Promise<TranscriptionProvider>,
): Promise<ProcessResult> {
  try {
    return await processRecording(id, store, getProvider);
  } catch (error) {
    console.error(`Retrying recording ${id} failed: ${String(error)}`);
    return { status: "failed", error: String(error) };
  }
}

async function removeAbandonedUploads(db: SupabaseAdminClient): Promise<number> {
  const before = new Date(Date.now() - ABANDONED_AFTER_MS).toISOString();
  const { data, error } = await db
    .from("recordings")
    .select("id, storage_path, created_at")
    .eq("status", "pending_upload")
    .lt("created_at", before)
    .order("created_at")
    .limit(BATCH_SIZE);
  if (error) throw new Error(`Could not find abandoned uploads: ${error.message}`);

  const bucket = db.storage.from(RECORDINGS_BUCKET);
  let removed = 0;
  for (const recording of data) {
    const hasFile = recording.storage_path ? await fileExists(db, recording.storage_path) : false;
    if (hasFile === null) continue; // could not check: try again next run

    const age = Date.now() - new Date(recording.created_at).getTime();
    if (hasFile && age < ABANDONED_WITH_FILE_AFTER_MS) continue;

    if (hasFile && recording.storage_path) {
      const { error: removeError } = await bucket.remove([recording.storage_path]);
      if (removeError) continue;
    }
    const { error: deleteError } = await db
      .from("recordings")
      .delete()
      .eq("id", recording.id)
      .eq("status", "pending_upload");
    if (!deleteError) removed++;
  }
  return removed;
}

/** True or false, or null when storage could not be asked. */
async function fileExists(db: SupabaseAdminClient, storagePath: string): Promise<boolean | null> {
  const slash = storagePath.lastIndexOf("/");
  const folder = storagePath.slice(0, slash);
  const name = storagePath.slice(slash + 1);
  const { data, error } = await db.storage.from(RECORDINGS_BUCKET).list(folder, { search: name });
  if (error) return null;
  return data.some((file) => file.name === name);
}

/**
 * A run that died on the last attempt (timeout, crash) leaves the recording in
 * "processing" with no attempts left, and the claim never takes it again. Mark
 * it failed so it stops waiting; its audio stays for a manual retry.
 */
async function failDeadLastAttempts(db: SupabaseAdminClient): Promise<number> {
  const staleBefore = new Date(Date.now() - STALE_PROCESSING_S * 1000).toISOString();
  const { data, error } = await db
    .from("recordings")
    .update({
      status: "failed",
      error: "The last attempt did not finish in time",
      processing_started_at: null,
    })
    .eq("status", "processing")
    .lt("processing_started_at", staleBefore)
    .gte("attempts", MAX_ATTEMPTS)
    .select("id");
  if (error) throw new Error(`Could not mark stuck recordings failed: ${error.message}`);
  return data.length;
}

async function deleteLeftoverAudio(db: SupabaseAdminClient): Promise<number> {
  const { data, error } = await db
    .from("recordings")
    .select("id, storage_path")
    .eq("status", "done")
    .not("storage_path", "is", null)
    .limit(BATCH_SIZE);
  if (error) throw new Error(`Could not find leftover audio: ${error.message}`);

  let deleted = 0;
  for (const recording of data) {
    if (!recording.storage_path) continue;
    const { error: removeError } = await db.storage
      .from(RECORDINGS_BUCKET)
      .remove([recording.storage_path]);
    if (removeError) continue;
    await db.from("recordings").update({ storage_path: null }).eq("id", recording.id);
    deleted++;
  }
  return deleted;
}

/** Oldest first: uploaded (waiting), failed with attempts left, and stuck with attempts left. */
async function findRecordingsToProcess(db: SupabaseAdminClient): Promise<string[]> {
  const staleBefore = new Date(Date.now() - STALE_PROCESSING_S * 1000).toISOString();
  const base = () =>
    db
      .from("recordings")
      .select("id, created_at")
      .not("storage_path", "is", null)
      .order("created_at")
      .limit(BATCH_SIZE);

  const results = await Promise.all([
    base().eq("status", "uploaded"),
    base().eq("status", "failed").lt("attempts", MAX_ATTEMPTS),
    base()
      .eq("status", "processing")
      .lt("processing_started_at", staleBefore)
      .lt("attempts", MAX_ATTEMPTS),
  ]);

  const rows = [];
  for (const { data, error } of results) {
    if (error) throw new Error(`Could not find recordings to process: ${error.message}`);
    rows.push(...data);
  }
  return rows.sort((a, b) => a.created_at.localeCompare(b.created_at)).map((r) => r.id);
}
