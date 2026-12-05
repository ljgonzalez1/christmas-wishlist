/**
 * "This browser had a remembered session" (16.4): a plain cookie of the page's own host, set while a session with
 * "keep me signed in" is open here and removed when the person signs out (or signs in without it). With it, the home
 * page knows a visitor without a working session is a member whose session ended (→ the sign-in page) and not a
 * guest (→ the landing page). It holds no identity, only "1"; the session itself never depends on it.
 */
export const MEMBER_MARKER_COOKIE = 'ln-member'
/** The session cookie (server/modules/auth/session-cookies.ts): present but not accepted = an ended session */
export const SESSION_COOKIE_NAME = 'ln_session'
const MARKER_MAX_AGE_SECONDS = 400 * 24 * 60 * 60

function writeMarker(value: string, maxAgeSeconds: number): void {
  if (import.meta.server) return
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${MEMBER_MARKER_COOKIE}=${value}; Max-Age=${maxAgeSeconds}; Path=/; SameSite=Lax${secure}`
}

export function markMemberDevice(): void {
  writeMarker('1', MARKER_MAX_AGE_SECONDS)
}

export function forgetMemberDevice(): void {
  writeMarker('', 0)
}

/** 16.11.1: whether this browser had a remembered session (read in the browser only). */
export function isMemberDevice(): boolean {
  if (import.meta.server) return false
  return document.cookie.split(';').some(part => part.trim() === `${MEMBER_MARKER_COOKIE}=1`)
}
