/** Status used when the server could not be reached at all (offline, DNS, connection reset). */
export const NETWORK_FAILURE_STATUS = 0

export interface ApiErrorInit {
  status: number
  /** Dictionary key of the server message ("errors.badCredentials"), when the server sent one */
  code: string | null
  /** Already translated, ready to show */
  message: string
  fieldErrors: Record<string, string>
  details: Record<string, unknown>
}

/** A failed API call, ready to show: translated message, per-field messages and machine-readable details. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string | null
  readonly fieldErrors: Record<string, string>
  readonly details: Record<string, unknown>

  constructor(init: ApiErrorInit) {
    super(init.message)
    this.name = 'ApiError'
    this.status = init.status
    this.code = init.code
    this.fieldErrors = init.fieldErrors
    this.details = init.details
  }

  hasDetail(name: string): boolean {
    return this.details[name] === true
  }

  isNetworkFailure(): boolean {
    return this.status === NETWORK_FAILURE_STATUS
  }

  /** Nothing new can come from the server right now: offline, no copy on this device, or maintenance. */
  isUnreachable(): boolean {
    return this.status === NETWORK_FAILURE_STATUS || this.code === 'errors.offlineNoCopy' || this.code === 'errors.maintenance' || this.status === 504
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}
