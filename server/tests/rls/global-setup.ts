import { createClient } from "@supabase/supabase-js";
import type { TestProject } from "vitest/node";
import { usernameToEmail } from "../../src/lib/auth/username";
import { seedUsers, type SeedUsername } from "../fixtures/seed-data";
import { requireEnv } from "./env";

/**
 * Signs in every seed user once per test run and hands the access tokens to
 * the tests. Keeps us far below Supabase Auth's sign-in rate limit.
 */
export default async function setup(project: TestProject) {
  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const key = requireEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  const password = requireEnv("SEED_PASSWORD");
  requireEnv("SUPABASE_SERVICE_ROLE_KEY");

  const tokens = {} as Record<SeedUsername, string>;
  const ids = {} as Record<SeedUsername, string>;

  for (const user of seedUsers) {
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.signInWithPassword({
      email: usernameToEmail(user.username),
      password,
    });
    if (error || !data.session) {
      throw new Error(
        `Sign-in as ${user.username} failed (${error?.message}). Did you run npm run db:seed?`,
      );
    }
    tokens[user.username] = data.session.access_token;
    ids[user.username] = data.user.id;
  }

  project.provide("tokens", tokens);
  project.provide("userIds", ids);
}

declare module "vitest" {
  export interface ProvidedContext {
    tokens: Record<SeedUsername, string>;
    userIds: Record<SeedUsername, string>;
  }
}
