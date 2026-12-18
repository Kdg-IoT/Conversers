import { after } from "next/server";
import { z } from "zod";
import { completeUploadSchema, deviceError, parseJsonBody } from "@/lib/devices/api";
import { authenticateDevice } from "@/lib/devices/auth";
import { processRecordingNow } from "@/lib/processing";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** Transcription runs after the response (see below) and can take minutes. */
export const maxDuration = 300;

/**
 * POST /api/device/uploads/{id}/complete  { size_bytes } → { status }
 *
 * Checks that the file is in storage with the size the device reports, then
 * marks the recording uploaded. Safe to repeat: a recording that is already
 * past pending_upload just returns its current status.
 *
 * On a size mismatch the stored file is removed, so the device can PUT it
 * again to the same upload URL while that is still valid.
 */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/device/uploads/[id]/complete">,
) {
  const db = createSupabaseAdminClient();
  const device = await authenticateDevice(request, db);
  if (!device) return deviceError("unauthorized");

  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return deviceError("not_found");

  const body = await parseJsonBody(request, completeUploadSchema);
  if (!body) return deviceError("invalid_body");

  // Only the device that created the recording may complete it.
  const { data: recording, error } = await db
    .from("recordings")
    .select("id, status, storage_path")
    .eq("id", id)
    .eq("device_id", device.id)
    .maybeSingle();
  if (error) return deviceError("server_error");
  if (!recording) return deviceError("not_found");

  if (recording.status !== "pending_upload" || !recording.storage_path) {
    return Response.json({ status: recording.status });
  }

  const bucket = db.storage.from("recordings");
  const { data: info } = await bucket.info(recording.storage_path);
  if (!info) return deviceError("not_uploaded");

  if (info.size !== body.size_bytes) {
    await bucket.remove([recording.storage_path]);
    return deviceError("size_mismatch");
  }

  const { data: updated, error: updateError } = await db
    .from("recordings")
    .update({ status: "uploaded", size_bytes: body.size_bytes })
    .eq("id", recording.id)
    .eq("status", "pending_upload")
    .select("status")
    .maybeSingle();
  if (updateError) return deviceError("server_error");

  // Transcribe right after answering, so the device can go back to sleep. If
  // this run fails or is cut off, the retry cron picks the recording up.
  after(async () => {
    try {
      await processRecordingNow(recording.id);
    } catch (error) {
      console.error(`Processing recording ${recording.id} could not start: ${String(error)}`);
    }
  });

  return Response.json({ status: updated?.status ?? "uploaded" });
}
