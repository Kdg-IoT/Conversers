import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { AppUser, AuthAdapter, SignInInput, SignInResult } from "./types";
import { emailToUsername, usernameToEmail } from "./username";

/** Only the parts of the Supabase client this adapter needs (easy to mock). */
export type SupabaseAuthClient = Pick<SupabaseClient, "auth">;

function toAppUser(user: User): AppUser {
  return { id: user.id, username: emailToUsername(user.email) };
}

/** Username + password login, backed by Supabase Auth (see ./username.ts). */
export class SupabaseLocalAuthAdapter implements AuthAdapter {
  constructor(
    private readonly getClient: () => Promise<SupabaseAuthClient>,
  ) {}

  async getCurrentUser(): Promise<AppUser | null> {
    const client = await this.getClient();
    // getUser() validates the session with the Auth server; never trust
    // getSession() alone on the server.
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) return null;
    return toAppUser(data.user);
  }

  async signIn({ username, password }: SignInInput): Promise<SignInResult> {
    const client = await this.getClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: usernameToEmail(username),
      password,
    });
    if (error || !data.user) {
      const invalid =
        error?.code === "invalid_credentials" || error?.status === 400;
      return { ok: false, error: invalid ? "invalid_credentials" : "unknown" };
    }
    return { ok: true, user: toAppUser(data.user) };
  }

  async signOut(): Promise<void> {
    const client = await this.getClient();
    await client.auth.signOut();
  }
}
