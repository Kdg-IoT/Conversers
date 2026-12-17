"use server";

import { claimDevice } from "@/lib/devices/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type LinkDeviceState =
  | { status: "idle" }
  | { status: "linked"; deviceName: string }
  | { status: "error"; message: string };

const MESSAGES = {
  invalid_code:
    "This link code is invalid or has expired. Ask the device for a new code and scan it again.",
  already_linked:
    "This device is already linked to another account. Ask an admin to unlink it first.",
  no_profile:
    "Your account isn't set up yet (it has no school or role), so it can't link a device. Ask an admin.",
  unknown: "Something went wrong. Please try again.",
} as const;

export async function linkDeviceAction(
  _prev: LinkDeviceState,
  formData: FormData,
): Promise<LinkDeviceState> {
  const code = formData.get("code");
  if (typeof code !== "string") {
    return { status: "error", message: MESSAGES.invalid_code };
  }

  const result = await claimDevice(await createSupabaseServerClient(), code);
  if (!result.ok) return { status: "error", message: MESSAGES[result.error] };
  return { status: "linked", deviceName: result.deviceName };
}
