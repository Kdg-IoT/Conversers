import { getInternalSecret } from "@/lib/env";
import { hasBearerSecret } from "@/lib/internal-auth";
import { createSupabaseProcessingStore, runRetryJob } from "@/lib/processing";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getActiveProvider } from "@/lib/transcription";

export const maxDuration = 300;

/** Stop starting new work a little before Vercel stops the function. */
const SAFETY_MARGIN_MS = 10_000;

/**
 * GET /api/cron/retry → summary                          (internal)
 * Header: Authorization: Bearer <CRON_SECRET> (Vercel Cron adds it itself).
 *
 * Runs on the schedule in vercel.json: removes abandoned uploads, deletes
 * leftover audio and (re)processes waiting, failed and stuck recordings.
 */
export async function GET(request: Request) {
  if (!hasBearerSecret(request, getInternalSecret("CRON_SECRET"))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const deadline = Date.now() + maxDuration * 1000 - SAFETY_MARGIN_MS;
  const db = createSupabaseAdminClient();
  const summary = await runRetryJob(
    db,
    createSupabaseProcessingStore(db),
    () => getActiveProvider(db),
    deadline,
  );
  return Response.json(summary);
}
