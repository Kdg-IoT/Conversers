import type { SupabaseAdminClient } from "@/lib/supabase/admin";
import { hashDeviceToken, parseBearerToken } from "./token";

export type AuthenticatedDevice = {
  id: string;
  school_id: string;
  user_id: string | null;
  name: string;
};

/**
 * Finds the device behind the request's bearer token and records that it was
 * seen. Null when the header is missing or the token is unknown.
 */
export async function authenticateDevice(
  request: Request,
  db: SupabaseAdminClient,
): Promise<AuthenticatedDevice | null> {
  const token = parseBearerToken(request.headers.get("authorization"));
  if (!token) return null;

  const { data, error } = await db
    .from("devices")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("token_hash", hashDeviceToken(token))
    .select("id, school_id, user_id, name")
    .maybeSingle();

  if (error || !data) return null;
  return data;
}
