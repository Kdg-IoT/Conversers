import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";
import type { RecordingStatus } from "./format";

/**
 * Reads recordings and transcripts as the logged-in user. RLS decides what is
 * visible: students their own, teachers their classes, admins their school.
 */

export type RecordingListItem = {
  id: string;
  recordedAt: string;
  durationS: number;
  status: RecordingStatus;
  language: string | null;
  ownerName: string | null;
  preview: string | null;
};

export type RecordingDetail = {
  id: string;
  recordedAt: string;
  durationS: number;
  status: RecordingStatus;
  language: string | null;
  ownerName: string | null;
  transcript: {
    text: string;
    segments: Json | null;
    editedAt: string | null;
  } | null;
};

const PREVIEW_LENGTH = 160;

type TranscriptJoin = { text: string; segments: Json | null; edited_at: string | null };

// One-to-one embeds come back as an object; be tolerant of an array too.
function single<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value;
}

function preview(text: string | undefined): string | null {
  if (!text) return null;
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > PREVIEW_LENGTH ? `${flat.slice(0, PREVIEW_LENGTH)}…` : flat;
}

export async function listRecordings(): Promise<RecordingListItem[]> {
  const db = await createSupabaseServerClient();
  const { data, error } = await db
    .from("recordings")
    .select(
      "id, recorded_at, duration_s, status, detected_language, owner:profiles(full_name), transcript:transcripts(text)",
    )
    .neq("status", "pending_upload")
    .order("recorded_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Could not load recordings: ${error.message}`);

  return data.map((row) => ({
    id: row.id,
    recordedAt: row.recorded_at,
    durationS: row.duration_s,
    status: row.status,
    language: row.detected_language,
    ownerName: single(row.owner)?.full_name ?? null,
    preview: preview(single(row.transcript as { text: string } | { text: string }[] | null)?.text),
  }));
}

/** The recording with its transcript, or null when it does not exist or is not visible. */
export async function getRecording(id: string): Promise<RecordingDetail | null> {
  const db = await createSupabaseServerClient();
  const { data, error } = await db
    .from("recordings")
    .select(
      "id, recorded_at, duration_s, status, detected_language, owner:profiles(full_name), transcript:transcripts(text, segments, edited_at)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Could not load the recording: ${error.message}`);
  if (!data) return null;

  const transcript = single(data.transcript as TranscriptJoin | TranscriptJoin[] | null);
  return {
    id: data.id,
    recordedAt: data.recorded_at,
    durationS: data.duration_s,
    status: data.status,
    language: data.detected_language,
    ownerName: single(data.owner)?.full_name ?? null,
    transcript: transcript
      ? { text: transcript.text, segments: transcript.segments, editedAt: transcript.edited_at }
      : null,
  };
}
