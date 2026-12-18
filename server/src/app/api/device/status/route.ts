import { deviceError } from "@/lib/devices/api";
import { authenticateDevice } from "@/lib/devices/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** GET /api/device/status → { linked, user_name? } */
export async function GET(request: Request) {
  const db = createSupabaseAdminClient();
  const device = await authenticateDevice(request, db);
  if (!device) return deviceError("unauthorized");

  if (!device.user_id) return Response.json({ linked: false });

  const { data: profile } = await db
    .from("profiles")
    .select("full_name")
    .eq("id", device.user_id)
    .single();

  return Response.json({ linked: true, user_name: profile?.full_name });
}
