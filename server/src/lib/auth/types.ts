/** The user as the app sees it, independent of the login provider. */
export type AppUser = {
  id: string;
  username: string | null;
};

export type SignInInput = {
  username: string;
  password: string;
};

export type SignInError = "invalid_credentials" | "unknown";

export type SignInResult =
  | { ok: true; user: AppUser }
  | { ok: false; error: SignInError };

/**
 * All login/session logic goes through this interface (CLAUDE.md rule 4).
 * Now: SupabaseLocalAuthAdapter (username + password). Later: RoomiAuthAdapter.
 */
export interface AuthAdapter {
  getCurrentUser(): Promise<AppUser | null>;
  signIn(input: SignInInput): Promise<SignInResult>;
  signOut(): Promise<void>;
}
