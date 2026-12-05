/** Local file store (photos, e-mail web copies) and disk-usage watch. */
export const STORAGE = {
  /** Largest file the store hands out (anything bigger was not written by the app). */
  maxStoredFileBytes: 12_000_000,
  /** A volume at or above this usage is reported to the admin. */
  usageAlertPercent: 90,
  /** How often the volumes' usage is measured. */
  usageCheckIntervalMinutes: 15,
} as const
