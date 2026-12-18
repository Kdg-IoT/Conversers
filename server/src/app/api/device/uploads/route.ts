import { randomUUID } from "node:crypto";
import {
  createUploadSchema,
  deviceError,
  MAX_DURATION_S,
  parseJsonBody,
  recordingStoragePath,
  UPLOAD_URL_TTL_MS,
} from "@/lib/devices/api";
import { authenticateDevice } from "@/lib/devices/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * POST /api/device/uploads
 *   { recorded_at, duration_s, content_type } → { recording_id, upload_url, expires_at }
 *
 * Creates a recording (status pending_upload) for the device's linked user
 * and a signed URL the device PUTs the WAV file to.
 */
export async function POST(request: Request) {
  const db = createSupabaseAdminClient();
  const device = await authenticateDevice(request, db);
  if (!device) return deviceError("unauthorized");
  if (!device.user_id) return deviceError("not_linked");

  const body = await parseJsonBody(request, createUploadSchema);
  if (!body) return deviceError("invalid_body");
  if (body.duration_s > MAX_DURATION_S) return deviceError("too_large");

  const recordingId = randomUUID();
  const storagePath = recordingStoragePath(device.school_id, recordingId);

  const { error: insertError } = await db.from("recordings").insert({
    id: recordingId,
    school_id: device.school_id,
    user_id: device.user_id,
    device_id: device.id,
    storage_path: storagePath,
    content_type: body.content_type,
    duration_s: body.duration_s,
    recorded_at: body.recorded_at,
  });
  if (insertError) return deviceError("server_error");

  const { data: signed, error: signError } = await db.storage
    .from("recordings")
    .createSignedUploadUrl(storagePath);
  if (signError || !signed) {
    await db.from("recordings").delete().eq("id", recordingId);
    return deviceError("server_error");
  }

  return Response.json(
    {
      recording_id: recordingId,
      upload_url: signed.signedUrl,
      expires_at: new Date(Date.now() + UPLOAD_URL_TTL_MS).toISOString(),
    },
    { status: 201 },
  );
}
