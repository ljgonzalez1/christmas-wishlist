/**
 * Wall-clock time in an IANA zone. Server and browser format with the SAME zone (the browser's, reported through a
 * cookie, otherwise the site's), so server and client HTML match.
 */

const TIME_ZONE_PATTERN = /^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+){0,2}$/
const formatters = new Map<string, Intl.DateTimeFormat | null>()

function createFormatter(timeZone: string): Intl.DateTimeFormat | null {
  try {
    // 'en-US' exists even with a reduced ICU; only the numeric parts are used
    return new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
  }
  catch {
    return null
  }
}

function getFormatter(timeZone: string): Intl.DateTimeFormat | null {
  if (!formatters.has(timeZone)) {
    if (formatters.size > 50) formatters.clear()
    formatters.set(timeZone, createFormatter(timeZone))
  }
  return formatters.get(timeZone) ?? null
}

/** A valid IANA zone supported by the JavaScript engine. */
export function isTimeZone(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 64 && (value === 'UTC' || TIME_ZONE_PATTERN.test(value)) && getFormatter(value) !== null
}

export interface WallClock {
  year: number
  month: number
  day: number
  hours: number
  minutes: number
}

/** Date and time as a clock in the zone shows them (the process's own zone without a valid zone). */
export function readWallClock(instant: Date, timeZone?: string | null): WallClock {
  const formatter = timeZone ? getFormatter(timeZone) : null
  const parts = new Map<string, number>()
  for (const part of formatter?.formatToParts(instant) ?? []) {
    if (part.type !== 'literal') parts.set(part.type, Number(part.value))
  }
  if (parts.get('year') && parts.get('month') && parts.get('day')) {
    return { year: parts.get('year')!, month: parts.get('month')!, day: parts.get('day')!, hours: (parts.get('hour') ?? 0) % 24, minutes: parts.get('minute') ?? 0 }
  }
  return { year: instant.getFullYear(), month: instant.getMonth() + 1, day: instant.getDate(), hours: instant.getHours(), minutes: instant.getMinutes() }
}

/** Offset of a zone at an instant (wall clock minus UTC), in milliseconds. */
export function getZoneOffsetMs(instantMs: number, timeZone?: string | null): number {
  const clock = readWallClock(new Date(instantMs), timeZone)
  return Date.UTC(clock.year, clock.month - 1, clock.day, clock.hours, clock.minutes) - Math.floor(instantMs / 60_000) * 60_000
}

/** UTC instant of a wall-clock time in a zone (daylight-saving aware). */
export function convertZonedToUtc(clock: WallClock, timeZone?: string | null): number {
  const guess = Date.UTC(clock.year, clock.month - 1, clock.day, clock.hours, clock.minutes)
  const firstOffset = getZoneOffsetMs(guess, timeZone)
  const secondOffset = getZoneOffsetMs(guess - firstOffset, timeZone)
  return guess - (secondOffset === firstOffset ? firstOffset : secondOffset)
}
