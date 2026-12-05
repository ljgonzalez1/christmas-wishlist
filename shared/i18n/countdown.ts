import { TUNING } from '../config/tuning'
import { convertZonedToUtc, readWallClock } from './time-zone'

const DAY_MS = TUNING.sharedI18nCountdown.DAY_MS

function countDayNumber(year: number, month: number, day: number): number {
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS)
}

export interface EventCountdown {
  days: number
  year: number
  month: number
  day: number
}

/** Days left until the next MM-DD date in the zone (deterministic for the same instant and zone). */
export function computeEventCountdown(monthDay: string, nowMs: number, timeZone?: string | null): EventCountdown {
  const [monthPart, dayPart] = monthDay.split('-').map(Number)
  const month = monthPart && monthPart >= 1 && monthPart <= 12 ? monthPart : 12
  const day = dayPart && dayPart >= 1 && dayPart <= 31 ? dayPart : 24
  const today = readWallClock(new Date(nowMs), timeZone)
  const todayNumber = countDayNumber(today.year, today.month, today.day)
  const thisYear = countDayNumber(today.year, month, day) - todayNumber
  if (thisYear >= 0) return { days: thisYear, year: today.year, month, day }
  return { days: countDayNumber(today.year + 1, month, day) - todayNumber, year: today.year + 1, month, day }
}

/** Days until the next birthday (0 = today). */
export function computeDaysUntilBirthday(day: number, month: number, nowMs: number, timeZone?: string | null): number {
  return computeEventCountdown(`${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, nowMs, timeZone).days
}

export interface ChristmasCountdown {
  targetMs: number
  days: number
  hours: number
  minutes: number
  seconds: number
  /** From 25 December 00:00 for 24 hours: the clock stays at zero and the site celebrates */
  isCelebrating: boolean
  /** When the celebration ends (the season's gifts are taken as given then) */
  celebrationEndsMs: number
  year: number
}

const CELEBRATION_MS = 24 * 3600 * 1000

function computeChristmasStart(year: number, timeZone?: string | null): number {
  return convertZonedToUtc({ year, month: 12, day: 25, hours: 0, minutes: 0 }, timeZone)
}

/**
 * Countdown to 25 December 00:00 in the zone. When it reaches zero it stays there for 24 hours (the celebration);
 * then it counts the days and hours to next year's.
 */
export function computeChristmasCountdown(nowMs: number, timeZone?: string | null): ChristmasCountdown {
  const { year: currentYear } = readWallClock(new Date(nowMs), timeZone)
  const thisYearStart = computeChristmasStart(currentYear, timeZone)
  const isCelebrating = nowMs >= thisYearStart && nowMs < thisYearStart + CELEBRATION_MS
  const year = nowMs < thisYearStart || isCelebrating ? currentYear : currentYear + 1
  const targetMs = year === currentYear ? thisYearStart : computeChristmasStart(year, timeZone)
  const totalSeconds = Math.max(0, Math.floor((targetMs - nowMs) / 1000))
  return {
    targetMs,
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    isCelebrating,
    celebrationEndsMs: targetMs + CELEBRATION_MS,
    year,
  }
}

/** The end of the most recent celebration at or before now: the moment that season's claimed gifts count as given. */
export function findLastCelebrationEnd(nowMs: number, timeZone?: string | null): { year: number, endsMs: number } {
  const { year } = readWallClock(new Date(nowMs), timeZone)
  const thisYearEnd = computeChristmasStart(year, timeZone) + CELEBRATION_MS
  return nowMs >= thisYearEnd ? { year, endsMs: thisYearEnd } : { year: year - 1, endsMs: computeChristmasStart(year - 1, timeZone) + CELEBRATION_MS }
}
