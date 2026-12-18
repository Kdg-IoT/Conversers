import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getPublicEnv } from "@/lib/env";

/**
 * Supabase client for server components, server actions and route handlers,
 * acting as the logged-in user (so RLS applies).
 *
 * Only `src/lib/auth/` may use `client.auth.*`. Other code uses this client
 * for data access only.
 */
export async function createSupabaseServerClient() {
  // User-scoped data is always per request. Without this, Cache Components
  // may prerender with cookies available, and supabase-js's session-expiry
  // check (Date.now()) triggers "unstable value while prerendering".
  await connection();

  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } =
    getPublicEnv();
  const cookieStore = await cookies();

  return createServerClient(
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Called from a server component, where cookies are read-only.
            // Safe to ignore: the proxy refreshes the session cookies.
          }
        },
      },
    },
  );
}

export type SupabaseServerClient = Awaited<
  ReturnType<typeof createSupabaseServerClient>
>;
