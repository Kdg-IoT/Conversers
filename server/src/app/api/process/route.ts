import { z } from "zod";
import { getInternalSecret } from "@/lib/env";
import { hasBearerSecret } from "@/lib/internal-auth";
import { processRecordingNow } from "@/lib/processing";

/** Transcription can take minutes (Vercel's maximum is 300 s). */
export const maxDuration = 300;

const bodySchema = z.object({ recording_id: z.uuid() });

/**
 * POST /api/process  { recording_id } → { status }      (internal)
 * Header: Authorization: Bearer <PROCESS_SECRET>
 *
 * Transcribes one recording now (docs/SPEC.md §1 step 6). Uploads are processed
 * automatically when the device completes them; use this to start one by hand,
 * or from a Supabase Database Webhook.
 *
 * status: done | failed | skipped (busy, already done, or no attempts left)
 *         | not_configured (KDG AI settings missing, see .env.example)
 */
export async function POST(request: Request) {
  if (!hasBearerSecret(request, getInternalSecret("PROCESS_SECRET"))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "invalid_body" }, { status: 400 });

  const result = await processRecordingNow(parsed.data.recording_id);
  return Response.json(result, { status: result.status === "not_configured" ? 503 : 200 });
}
