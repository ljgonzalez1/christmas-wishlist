import { TUNING } from '#shared/config/tuning'

const KIBIBYTE = TUNING.appUtilsQuantityFormat.KIBIBYTE
const MEBIBYTE = KIBIBYTE * 1024
const GIBIBYTE = MEBIBYTE * 1024
const MINUTE_SECONDS = TUNING.appUtilsQuantityFormat.MINUTE_SECONDS
const HOUR_SECONDS = TUNING.appUtilsQuantityFormat.HOUR_SECONDS
const DAY_SECONDS = TUNING.appUtilsQuantityFormat.DAY_SECONDS

/** "512 KiB", "3.4 MiB", "1,25 GiB" with the locale's decimal separator ("—" when unknown, "0 KiB" when empty). */
export function formatByteSize(bytes: number | null, decimalSeparator = '.'): string {
  if (bytes === null) return '—'
  const localizeDecimal = (value: string) => value.replace('.', decimalSeparator)
  if (bytes > GIBIBYTE) return `${localizeDecimal((bytes / GIBIBYTE).toFixed(2))} GiB`
  if (bytes > MEBIBYTE) return `${localizeDecimal((bytes / MEBIBYTE).toFixed(1))} MiB`
  return bytes <= 0 ? '0 KiB' : `${Math.max(1, Math.round(bytes / KIBIBYTE))} KiB`
}

/** "3 d 4 h", "5 h 12 min" or "7 min". */
export function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / DAY_SECONDS)
  const hours = Math.floor((seconds % DAY_SECONDS) / HOUR_SECONDS)
  const minutes = Math.floor((seconds % HOUR_SECONDS) / MINUTE_SECONDS)
  if (days) return `${days} d ${hours} h`
  return hours ? `${hours} h ${minutes} min` : `${minutes} min`
}
