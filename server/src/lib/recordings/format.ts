import { z } from "zod";
import type { Database, Json } from "@/types/database";

export type RecordingStatus = Database["public"]["Enums"]["recording_status"];

export type TranscriptSegment = { start: number; end: number; text: string };

const segmentsSchema = z.array(
  z.object({ start: z.number(), end: z.number(), text: z.string() }),
);

/** Segments as stored in transcripts.segments; anything malformed gives an empty list. */
export function parseSegments(value: Json | null): TranscriptSegment[] {
  const parsed = segmentsSchema.safeParse(value);
  return parsed.success ? parsed.data : [];
}

/** Seconds as m:ss, or h:mm:ss from one hour on. */
export function formatSeconds(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = String(s % 60).padStart(2, "0");
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${minutes}:${seconds}`;
}

const STATUS_LABELS: Record<RecordingStatus, string> = {
  pending_upload: "Uploading",
  uploaded: "Waiting",
  processing: "Transcribing",
  done: "Done",
  failed: "Failed",
};

export function statusLabel(status: RecordingStatus): string {
  return STATUS_LABELS[status];
}

const LANGUAGE_LABELS: Record<string, string> = {
  nl: "Dutch",
  fr: "French",
  en: "English",
};

export function languageLabel(code: string | null): string | null {
  if (!code) return null;
  return LANGUAGE_LABELS[code] ?? code.toUpperCase();
}

const dateFormat = new Intl.DateTimeFormat("nl-BE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Brussels",
});

/** A timestamp in Belgian time, the same on server and client. */
export function formatDateTime(iso: string): string {
  return dateFormat.format(new Date(iso));
}
