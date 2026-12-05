import { WATCH } from '../config/watch'

const MINUTE_MS = 60_000

/** An outage watch may mail again: under its daily cap and far enough from its last e-mail (send times of the last day). */
export function isWithinBudget(recentSends: readonly number[], now: number): boolean {
  if (recentSends.length >= WATCH.mailsPerDay) return false
  const lastSend = Math.max(0, ...recentSends)
  return now - lastSend >= WATCH.minutesBetweenMails * MINUTE_MS
}
