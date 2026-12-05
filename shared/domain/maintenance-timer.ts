/**
 * Maintenance with an automatic end (16.4.1): the admin may give the moment the site opens again by itself. The site
 * is closed while maintenance is on and that moment has not come; once it passes, everything behaves as if the admin
 * had turned maintenance off (and the server records it so).
 */
export const MAINTENANCE_MAX_DAYS = 2
/** The panel's slider moves in steps of 10 minutes, up to MAINTENANCE_MAX_DAYS (16.7.0) */
export const MAINTENANCE_STEP_MINUTES = 10
export const MAINTENANCE_MAX_MINUTES = MAINTENANCE_MAX_DAYS * 24 * 60
const DAY_MS = 86_400_000

/** A stored end (ISO 8601 instant), or null when there is none or it is not a valid date. */
export function readMaintenanceEnd(value: unknown): Date | null {
  if (typeof value !== 'string' || value.length > 40) return null
  const end = new Date(value)
  return Number.isNaN(end.getTime()) ? null : end
}

/** Whether the site is closed now: maintenance on and its end (if any) still to come. */
export function isMaintenanceActive(isOn: boolean, end: Date | null, now: number): boolean {
  return isOn && (end === null || end.getTime() > now)
}

/** What every part of the app sees (site settings): closed or not, and the end while it is closed. */
export function resolveMaintenance(storedOn: unknown, storedEnd: unknown, now: number): { maintenance: boolean, maintenanceUntil: string | null } {
  const end = readMaintenanceEnd(storedEnd)
  const maintenance = isMaintenanceActive(storedOn === true, end, now)
  return { maintenance, maintenanceUntil: maintenance && end ? end.toISOString() : null }
}

/**
 * Time left until the end, for the blue bar's countdown (16.7.0): "4:05" under an hour, "3:04:05" under a day,
 * "1 d 03:04:05" beyond (language-neutral). "0:00" once it has come.
 */
export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000))
  const days = Math.floor(totalSeconds / 86_400)
  const hours = Math.floor(totalSeconds % 86_400 / 3600)
  const minutes = Math.floor(totalSeconds % 3600 / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  if (days > 0) return `${days} d ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${seconds}`
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
  return `${minutes}:${seconds}`
}

/** How far an end saved before 16.7.0 could be (it keeps working; a new end is limited to MAINTENANCE_MAX_DAYS). */
const SAVED_END_MAX_DAYS = 30

/**
 * An end the admin may choose: a valid instant in the future, at most MAINTENANCE_MAX_DAYS ahead (2 days since
 * 16.7.0). `keptEnd`: the end already saved; sent back unchanged it stays valid up to its old limit, so saving
 * other settings never fails because of an end chosen before 16.7.0.
 */
export function isValidMaintenanceEnd(value: string, now: number, keptEnd: string | null = null): boolean {
  const end = readMaintenanceEnd(value)
  if (end === null || end.getTime() <= now) return false
  const kept = readMaintenanceEnd(keptEnd)
  const maxDays = kept !== null && kept.getTime() === end.getTime() ? SAVED_END_MAX_DAYS : MAINTENANCE_MAX_DAYS
  return end.getTime() <= now + maxDays * DAY_MS
}

/** The form's own check: a plausible end (the server then applies the exact limit, see isValidMaintenanceEnd). */
export function isPlausibleMaintenanceEnd(value: string, now: number): boolean {
  const end = readMaintenanceEnd(value)
  return end !== null && end.getTime() > now && end.getTime() <= now + SAVED_END_MAX_DAYS * DAY_MS
}
