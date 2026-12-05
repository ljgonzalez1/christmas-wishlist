/**
 * Instants as a `<input type="datetime-local">` shows them: "YYYY-MM-DDTHH:mm" in the browser's own time zone (the
 * admin types the time they see on their clock), and back to an ISO 8601 instant for the server.
 */
const padTwo = (value: number): string => String(value).padStart(2, '0')

export function convertToLocalInput(instant: string | null | undefined): string {
  if (!instant) return ''
  const date = new Date(instant)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${padTwo(date.getMonth() + 1)}-${padTwo(date.getDate())}T${padTwo(date.getHours())}:${padTwo(date.getMinutes())}`
}

/** null for an empty or unreadable value */
export function convertToInstant(localValue: string): string | null {
  if (!localValue) return null
  const date = new Date(localValue)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

/** The local input value a number of minutes from now (rounded up to the next whole minute) */
export function buildLocalInputIn(minutes: number, now = Date.now()): string {
  const minute = 60_000
  return convertToLocalInput(new Date(Math.ceil((now + minutes * minute) / minute) * minute).toISOString())
}
