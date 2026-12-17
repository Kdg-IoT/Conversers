import type { SupabaseServerClient } from "@/lib/supabase/server";
import { linkCodeSchema } from "./link-code";

export type ClaimDeviceResult =
  | { ok: true; deviceName: string }
  | { ok: false; error: "invalid_code" | "already_linked" | "no_profile" | "unknown" };

/**
 * Links the device behind a link code to the logged-in user. Runs as that
 * user (RLS client); public.claim_device() does every check.
 */
export async function claimDevice(
  client: Pick<SupabaseServerClient, "rpc">,
  rawCode: string,
): Promise<ClaimDeviceResult> {
  const code = linkCodeSchema.safeParse(rawCode);
  if (!code.success) return { ok: false, error: "invalid_code" };

  const { data, error } = await client.rpc("claim_device", { p_code: code.data });
  if (error) {
    if (error.message === "link_code_invalid") return { ok: false, error: "invalid_code" };
    if (error.message === "device_already_linked") return { ok: false, error: "already_linked" };
    // Logged in, but the account has no profile (no school or role).
    if (error.message === "not_authenticated") return { ok: false, error: "no_profile" };
    console.error("claim_device failed", { code: error.code, message: error.message });
    return { ok: false, error: "unknown" };
  }
  const device = data?.[0];
  if (!device) {
    console.error("claim_device returned no device");
    return { ok: false, error: "unknown" };
  }
  return { ok: true, deviceName: device.device_name };
}
