const BASE = "http://same-site.invalid";

/**
 * Where to send the user after login. Only same-site paths are allowed, so
 * a crafted ?next= link can't redirect to another site.
 */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/";
  // Let the URL parser decide: it also catches "//evil.com", "/\evil.com"
  // and tricks with tabs or newlines, which browsers treat the same way.
  let url: URL;
  try {
    url = new URL(next, BASE);
  } catch {
    return "/";
  }
  if (url.origin !== BASE || url.pathname.startsWith("/login")) return "/";
  return url.pathname + url.search;
}
