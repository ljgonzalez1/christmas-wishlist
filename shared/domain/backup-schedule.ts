/**
 * Automatic backups (16.7.0): off by default; daily, weekly or monthly at a time of day in the site's time zone
 * (by default daily at 04:20). Every period has one slot ("2026-11-30T04:20"); a slot is attempted at most once,
 * however it ends, so a failing backup is never retried in a loop. A slot that passed while the server was down is
 * still taken the same day.
 */
export const BACKUP_FREQUENCIES = ['daily', 'weekly', 'monthly'] as const
export type BackupFrequency = typeof BACKUP_FREQUENCIES[number]

export interface BackupSchedule {
  enabled: boolean
  frequency: BackupFrequency
  /** HH:MM, 24 h, in the site's time zone */
  time: string
  /** 0 = Sunday … 6 = Saturday (weekly) */
  weekday: number
  /** 1–31 (monthly; a shorter month uses its last day) */
  monthDay: number
}

export const DEFAULT_BACKUP_SCHEDULE: BackupSchedule = { enabled: false, frequency: 'daily', time: '04:20', weekday: 0, monthDay: 1 }
export const BACKUP_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/

interface LocalParts {
  year: number
  month: number
  day: number
  weekday: number
  time: string
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

/** A stored schedule, every missing or wrong part replaced by its default. */
export function readBackupSchedule(value: unknown): BackupSchedule {
  const stored = (typeof value === 'object' && value !== null ? value : {}) as Partial<Record<keyof BackupSchedule, unknown>>
  const pickInteger = (candidate: unknown, min: number, max: number, fallback: number): number =>
    (typeof candidate === 'number' && Number.isInteger(candidate) && candidate >= min && candidate <= max ? candidate : fallback)
  return {
    enabled: stored.enabled === true,
    frequency: BACKUP_FREQUENCIES.includes(stored.frequency as BackupFrequency) ? stored.frequency as BackupFrequency : DEFAULT_BACKUP_SCHEDULE.frequency,
    time: typeof stored.time === 'string' && BACKUP_TIME_PATTERN.test(stored.time) ? stored.time : DEFAULT_BACKUP_SCHEDULE.time,
    weekday: pickInteger(stored.weekday, 0, 6, DEFAULT_BACKUP_SCHEDULE.weekday),
    monthDay: pickInteger(stored.monthDay, 1, 31, DEFAULT_BACKUP_SCHEDULE.monthDay),
  }
}

/** The wall clock of an instant in a time zone. */
export function readLocalParts(instant: number, timeZone: string): LocalParts {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(instant)).map(part => [part.type, part.value]))
  return {
    year: Number(parts.year), month: Number(parts.month), day: Number(parts.day), weekday: WEEKDAYS[parts.weekday ?? 'Sun'] ?? 0,
    time: `${parts.hour === '24' ? '00' : parts.hour}:${parts.minute}`,
  }
}

function countDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

function formatDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Whether the schedule has a slot on this calendar day. */
function isScheduledDay(schedule: BackupSchedule, year: number, month: number, day: number, weekday: number): boolean {
  if (schedule.frequency === 'daily') return true
  if (schedule.frequency === 'weekly') return weekday === schedule.weekday
  return day === Math.min(schedule.monthDay, countDaysInMonth(year, month))
}

/** Today's slot ("YYYY-MM-DDTHH:MM", local) once its time has come, or null (no slot today, or not yet). */
export function findCurrentSlot(schedule: BackupSchedule, timeZone: string, now: number): string | null {
  const local = readLocalParts(now, timeZone)
  if (!isScheduledDay(schedule, local.year, local.month, local.day, local.weekday) || local.time < schedule.time) return null
  return `${formatDate(local.year, local.month, local.day)}T${schedule.time}`
}

/** The slot to take now: today's, when the schedule is on and that slot was not attempted yet. */
export function findDueSlot(schedule: BackupSchedule, timeZone: string, now: number, lastSlot: string | null): string | null {
  if (!schedule.enabled) return null
  const slot = findCurrentSlot(schedule, timeZone, now)
  return slot !== null && slot !== lastSlot ? slot : null
}

/** The next slot to come ("YYYY-MM-DD HH:MM", local), for the panel; null while the schedule is off. */
export function findNextSlot(schedule: BackupSchedule, timeZone: string, now: number, lastSlot: string | null): string | null {
  if (!schedule.enabled) return null
  const today = readLocalParts(now, timeZone)
  for (let offset = 0; offset <= 62; offset++) {
    const date = new Date(Date.UTC(today.year, today.month - 1, today.day + offset))
    const [year, month, day] = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()]
    if (!isScheduledDay(schedule, year, month, day, date.getUTCDay())) continue
    const slot = `${formatDate(year, month, day)}T${schedule.time}`
    if (offset === 0 && (today.time > schedule.time || slot === lastSlot)) continue
    return slot.replace('T', ' ')
  }
  return null
}
