/**
 * Secrets never reach a log line: whatever writes it (our own entries, a library's console output, the dev
 * server's request lines), these are replaced before the line is written to stdout or to the log file.
 * - JSON Web Tokens (approval and confirmation links carry them);
 * - credentials or tokens in a query string ("?username=…&password=…", "?t=…" of a signed photo, "?token=…");
 * - the token segment of the site's one-time links (/r/…, /mail/…, /split/…, /auth/reset/…).
 */
const JWT = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}/g
const SECRET_QUERY = /([?&](?:password|passwd|pass|pwd|new-password|current-password|username|login|email|token|t|code|secret|key|sig|signature|auth)=)[^&\s"'#\\]+/gi
const TOKEN_PATH = /(\/(?:r|mail|split|auth\/reset|auth\/email|auth\/change-password)\/)[A-Za-z0-9_.~%-]{12,}/g

export function maskSecrets(text: string): string {
  if (!text) return text
  return text.replace(JWT, '[jwt]').replace(SECRET_QUERY, '$1[redacted]').replace(TOKEN_PATH, '$1[token]')
}
