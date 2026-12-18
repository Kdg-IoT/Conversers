import { createClient } from "@supabase/supabase-js";
import { inject } from "vitest";
import type { Database } from "@/types/database";
import type { SeedUsername } from "../fixtures/seed-data";
import { requireEnv } from "./env";

const url = () => requireEnv("NEXT_PUBLIC_SUPABASE_URL");
const publishableKey = () => requireEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const noSession = { persistSession: false, autoRefreshToken: false } as const;

/** Data client acting as a seed user (RLS applies). */
export function as(username: SeedUsername) {
  const token = inject("tokens")[username];
  return createClient<Database>(url(), publishableKey(), {
    accessToken: async () => token,
  });
}

/** Data client with no login (anon role). */
export function anon() {
  return createClient<Database>(url(), publishableKey(), { auth: noSession });
}

/** Bypasses RLS. Only for test setup/cleanup, never for assertions about access. */
export function service() {
  return createClient<Database>(url(), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: noSession,
  });
}

export function userId(username: SeedUsername): string {
  return inject("userIds")[username];
}
