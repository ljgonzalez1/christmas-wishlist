/** Families of problems the app cannot solve by itself; each has a plain-language text (dictionary `alerts.kinds.*`). */
export const PROBLEM_KINDS = [
  'database_unreachable', 'database_error', 'disk_full', 'storage_usage', 'file_store', 'timeout', 'external_service', 'unexpected',
  'api_unreachable', 'pages_unreachable',
] as const
export type ProblemKind = (typeof PROBLEM_KINDS)[number]

/** A problem's id in the admin's log (same rule as the database column). */
export const PROBLEM_FINGERPRINT_PATTERN = /^[0-9a-f]{16,64}$/
