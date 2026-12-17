import { z } from "zod";

/**
 * Device API contract (docs/DEVICE_API.md). Responses stay tiny: the ESP32
 * parses them with little memory.
 */

/** Assumed maximum recording length (docs/SPEC.md §1, OPEN). */
export const MAX_DURATION_S = 15 * 60;

/** Supabase signed upload URLs are valid for 2 hours (not configurable). */
export const UPLOAD_URL_TTL_MS = 2 * 60 * 60 * 1000;

export const RECORDING_CONTENT_TYPES = ["audio/wav", "audio/x-wav"] as const;

export const createUploadSchema = z.object({
  recorded_at: z.iso.datetime({ offset: true }),
  duration_s: z.int().positive(),
  content_type: z.enum(RECORDING_CONTENT_TYPES),
});

export const completeUploadSchema = z.object({
  size_bytes: z.int().positive(),
});

export type DeviceErrorCode =
  | "unauthorized"
  | "not_linked"
  | "already_linked"
  | "invalid_body"
  | "too_large"
  | "not_found"
  | "not_uploaded"
  | "size_mismatch"
  | "server_error";

const STATUS: Record<DeviceErrorCode, number> = {
  unauthorized: 401,
  not_linked: 409,
  already_linked: 409,
  invalid_body: 400,
  too_large: 413,
  not_found: 404,
  not_uploaded: 422,
  size_mismatch: 422,
  server_error: 500,
};

export function deviceError(code: DeviceErrorCode): Response {
  return Response.json({ error: code }, { status: STATUS[code] });
}

/** Parses a JSON body against a schema; null when it isn't valid. */
export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T | null> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return null;
  }
  const parsed = schema.safeParse(body);
  return parsed.success ? parsed.data : null;
}

/** Storage path of a recording's audio in the "recordings" bucket. */
export function recordingStoragePath(schoolId: string, recordingId: string): string {
  return `${schoolId}/${recordingId}.wav`;
}
