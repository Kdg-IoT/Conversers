import { deviceError } from "@/lib/devices/api";
import { authenticateDevice } from "@/lib/devices/auth";
import { generateLinkCode, LINK_CODE_TTL_MS } from "@/lib/devices/link-code";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const UNIQUE_VIOLATION = "23505";

/**
 * POST /api/device/link-code → { code, link_url, expires_at }
 *
 * For an unlinked device: a fresh one-time code (15 min). Older unused codes
 * of this device stop working. The device shows link_url as a QR code.
 */
export async function POST(request: Request) {
  const db = createSupabaseAdminClient();
  const device = await authenticateDevice(request, db);
  if (!device) return deviceError("unauthorized");
  if (device.user_id) return deviceError("already_linked");

  const { error: deleteError } = await db
    .from("device_link_codes")
    .delete()
    .eq("device_id", device.id)
    .is("used_at", null);
  if (deleteError) return deviceError("server_error");

  const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS).toISOString();

  // A collision is very unlikely (31^8 codes); retry a few times anyway.
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = generateLinkCode();
    const { error } = await db.from("device_link_codes").insert({
      school_id: device.school_id,
      device_id: device.id,
      code,
      expires_at: expiresAt,
    });
    if (!error) {
      const linkUrl = new URL(`/link/${code}`, request.url).toString();
      return Response.json(
        { code, link_url: linkUrl, expires_at: expiresAt },
        { status: 201 },
      );
    }
    if (error.code !== UNIQUE_VIOLATION) break;
  }
  return deviceError("server_error");
}
