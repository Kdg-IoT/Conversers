/**
 * Users log in with a username. Supabase Auth needs an email, so each username
 * maps to a fixed internal address on a reserved domain that can never receive
 * mail (RFC 2606 ".invalid"). Users never see this address.
 */
export const USERNAME_EMAIL_DOMAIN = "users.roomi.invalid";

export function usernameToEmail(username: string): string {
  return `${username}@${USERNAME_EMAIL_DOMAIN}`;
}

/** Returns the username for an internal address, or null for any other email. */
export function emailToUsername(email: string | null | undefined): string | null {
  const suffix = `@${USERNAME_EMAIL_DOMAIN}`;
  if (!email || !email.endsWith(suffix)) return null;
  return email.slice(0, -suffix.length);
}
