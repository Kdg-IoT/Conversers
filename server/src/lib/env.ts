import { z } from "zod";

/**
 * Public env vars (safe for the browser). Next.js inlines NEXT_PUBLIC_* at
 * build time, so they must be referenced literally, not via process.env[key].
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export function getPublicEnv(): PublicEnv {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!parsed.success) {
    throw new Error(
      "Missing or invalid Supabase env vars. Copy .env.example to .env.local and fill it in.",
    );
  }
  return parsed.data;
}

const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

/**
 * Shared secrets for internal endpoints, sent as "Authorization: Bearer <secret>":
 *   PROCESS_SECRET : POST /api/process
 *   CRON_SECRET    : GET /api/cron/retry (Vercel Cron sends it by itself)
 * Null when not set; the endpoint then refuses every call.
 */
export function getInternalSecret(name: "PROCESS_SECRET" | "CRON_SECRET"): string | null {
  const value = process.env[name];
  return value && value.length >= 16 ? value : null;
}

/** Server-only secrets. Never call this from code that runs in the browser. */
export function getServerEnv(): z.infer<typeof serverEnvSchema> {
  const parsed = serverEnvSchema.safeParse({
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
  if (!parsed.success) {
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY in the server environment.");
  }
  return parsed.data;
}
