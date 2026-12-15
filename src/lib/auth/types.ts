/** The user as the app sees it, independent of the login provider. */
export type AppUser = {
  id: string;
  email: string | null;
};

export type SignInInput = {
  email: string;
  password: string;
};

export type SignInError = "invalid_credentials" | "unknown";

export type SignInResult =
  | { ok: true; user: AppUser }
  | { ok: false; error: SignInError };

/**
 * All login/session logic goes through this interface (CLAUDE.md rule 4).
 * Now: SupabaseLocalAuthAdapter. Later: RoomiAuthAdapter.
 */
export interface AuthAdapter {
  getCurrentUser(): Promise<AppUser | null>;
  signIn(input: SignInInput): Promise<SignInResult>;
  signOut(): Promise<void>;
}
