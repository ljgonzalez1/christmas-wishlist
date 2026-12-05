/**
 * How many of the admin's own e-mails a member may get (16.9.0): at most 5 in a moving window of 2 days counted in
 * blocks of 6 hours (UTC: 00, 06, 12 and 18 h) — the current block and the 7 before it. Every member has their own
 * count: one who reached it is skipped while the others still get the message. A message stops counting when its
 * block leaves the window.
 */
export const ADMIN_MAIL_LIMIT = 5
export const ADMIN_MAIL_BLOCK_HOURS = 6
export const ADMIN_MAIL_WINDOW_BLOCKS = 8
const BLOCK_MS = ADMIN_MAIL_BLOCK_HOURS * 60 * 60 * 1000

export function findBlockStart(at: number): number {
  return Math.floor(at / BLOCK_MS) * BLOCK_MS
}

/** The first instant that still counts now. */
export function computeWindowStart(now: number): number {
  return findBlockStart(now) - (ADMIN_MAIL_WINDOW_BLOCKS - 1) * BLOCK_MS
}

/** When a message sent then stops counting. */
export function computeCountEnd(sentAt: number): number {
  return findBlockStart(sentAt) + ADMIN_MAIL_WINDOW_BLOCKS * BLOCK_MS
}

export interface MailAllowance {
  used: number
  left: number
  /** When one more may be sent (null: it may now) */
  nextFreeAt: number | null
}

/** What the member's count allows now, from the times their admin messages were sent. */
export function describeMailAllowance(sentTimes: readonly number[], now: number): MailAllowance {
  const start = computeWindowStart(now)
  const counted = sentTimes.filter(time => time >= start).sort((left, right) => left - right)
  const left = Math.max(0, ADMIN_MAIL_LIMIT - counted.length)
  const blocking = counted[counted.length - ADMIN_MAIL_LIMIT]
  return { used: counted.length, left, nextFreeAt: left > 0 || blocking === undefined ? null : computeCountEnd(blocking) }
}
