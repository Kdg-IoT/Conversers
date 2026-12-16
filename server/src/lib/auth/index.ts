import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SupabaseLocalAuthAdapter } from "./supabase-local-adapter";
import type { AuthAdapter } from "./types";

export type { AppUser, AuthAdapter, SignInInput, SignInResult } from "./types";

/** The active auth adapter. Swap here when Roomi login arrives. */
export function getAuthAdapter(): AuthAdapter {
  return new SupabaseLocalAuthAdapter(createSupabaseServerClient);
}
