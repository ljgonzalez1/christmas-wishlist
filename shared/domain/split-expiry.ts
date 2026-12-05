import { TUNING } from '../config/tuning'
import { convertZonedToUtc, readWallClock } from '../i18n/time-zone'

const DAY_MS = TUNING.sharedDomainSplitExpiry.DAY_MS
export const SPLIT_MIN_DAYS = TUNING.sharedDomainSplitExpiry.SPLIT_MIN_DAYS
export const SPLIT_MAX_DAYS = TUNING.sharedDomainSplitExpiry.SPLIT_MAX_DAYS
export const SPLIT_DEFAULT_DAYS = TUNING.sharedDomainSplitExpiry.SPLIT_DEFAULT_DAYS

/** End of 26 December (site zone) of the current season, or of the next one once it has passed. */
function findSeasonDeadline(nowMs: number, timeZone?: string | null): number {
  const today = readWallClock(new Date(nowMs), timeZone)
  const computeDeadline = (year: number) => convertZonedToUtc({ year, month: 12, day: 26, hours: 23, minutes: 59 }, timeZone) + 59_999
  const thisSeason = computeDeadline(today.year)
  return thisSeason > nowMs ? thisSeason : computeDeadline(today.year + 1)
}

/** Expiry of a split invitation: now + 1..12 days, never after 26 December of the season. */
export function computeSplitExpiry(nowMs: number, days: number, timeZone?: string | null): Date {
  const boundedDays = Math.min(SPLIT_MAX_DAYS, Math.max(SPLIT_MIN_DAYS, Math.round(days)))
  return new Date(Math.min(nowMs + boundedDays * DAY_MS, findSeasonDeadline(nowMs, timeZone)))
}

/** Largest number of days that still fits before the 26 December deadline (at least 1). */
export function computeMaxSplitDays(nowMs: number, timeZone?: string | null): number {
  const deadline = computeSplitExpiry(nowMs, SPLIT_MAX_DAYS, timeZone).getTime()
  return Math.max(SPLIT_MIN_DAYS, Math.min(SPLIT_MAX_DAYS, Math.ceil((deadline - nowMs) / DAY_MS)))
}
