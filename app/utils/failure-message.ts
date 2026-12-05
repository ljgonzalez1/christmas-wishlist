import { isApiError } from '~/services/api/api-error'

/** The message to show for a failed action: the server's (already translated) or the given fallback. */
export function readFailureMessage(error: unknown, fallback: string): string {
  return isApiError(error) ? error.message : fallback
}

/** Per-field messages of a rejected form (empty when the failure was not about fields). */
export function readFieldErrors(error: unknown): Record<string, string> {
  return isApiError(error) ? { ...error.fieldErrors } : {}
}
