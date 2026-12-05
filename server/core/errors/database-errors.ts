/** Classifies PostgreSQL / network errors by their SQLSTATE or system code. */
function readErrorCode(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? (error as { code: unknown }).code : ''
  return typeof code === 'string' ? code : ''
}

const UNAVAILABLE_CODES: ReadonlySet<string> = new Set([
  '57P01', '57P02', '57P03', '08006', '08001', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'CONNECT_TIMEOUT',
  'CONNECTION_CLOSED', 'CONNECTION_ENDED', 'ENOTFOUND', 'EAI_AGAIN',
])

/** The database cannot be reached right now (worth retrying, then "system unstable"). */
export function isDatabaseUnavailable(error: unknown): boolean {
  return UNAVAILABLE_CODES.has(readErrorCode(error))
}

/** Two transactions collided (serialization failure, deadlock): safe to retry the whole transaction. */
export function isTransientConflict(error: unknown): boolean {
  const code = readErrorCode(error)
  return code === '40001' || code === '40P01'
}

export function isUniqueViolation(error: unknown): boolean {
  return readErrorCode(error) === '23505'
}
