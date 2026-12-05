import { sanitizeDeep } from '#shared/text/deep-sanitize'
import { PayloadRejectedError } from '#shared/text/payload-sanitizer'
import { sanitizeText } from '#shared/text/sanitize-text'
import { ApiError, NETWORK_FAILURE_STATUS } from './api-error'

/** Messages used when the server gave none (already translated by the caller). */
export interface FallbackMessages {
  offline: string
  fileTooLarge: string
  /** The data was refused before leaving the browser (too deep or too big) */
  rejectedPayload: string
  unexpected: string
}

/** What ofetch throws: the HTTP status and the parsed JSON body of the error. */
interface FetchFailureShape {
  status?: unknown
  statusCode?: unknown
  data?: unknown
}

interface ErrorBodyShape {
  message?: unknown
  statusCode?: unknown
  data?: unknown
}

const PAYLOAD_TOO_LARGE_STATUS = 413

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function readStatus(failure: FetchFailureShape, body: ErrorBodyShape): number {
  for (const candidate of [failure.status, failure.statusCode, body.statusCode]) {
    if (typeof candidate === 'number' && candidate > 0) return candidate
  }
  return NETWORK_FAILURE_STATUS
}

function readFieldErrors(details: Record<string, unknown>): Record<string, string> {
  const fieldErrors: Record<string, string> = {}
  if (!isRecord(details.fieldErrors)) return fieldErrors
  for (const [field, message] of Object.entries(details.fieldErrors)) {
    if (typeof message === 'string') fieldErrors[field] = sanitizeText(message, { multiline: true })
  }
  return fieldErrors
}

function selectFallbackMessage(status: number, messages: FallbackMessages): string {
  if (status === NETWORK_FAILURE_STATUS) return messages.offline
  if (status === PAYLOAD_TOO_LARGE_STATUS) return messages.fileTooLarge
  return messages.unexpected
}

/** Whatever a request threw, as an ApiError (sanitised; the server message wins over the fallbacks). */
export function convertToApiError(failure: unknown, messages: FallbackMessages): ApiError {
  if (failure instanceof ApiError) return failure
  if (failure instanceof PayloadRejectedError) {
    return new ApiError({ status: PAYLOAD_TOO_LARGE_STATUS, code: 'errors.payloadRejected', message: messages.rejectedPayload, fieldErrors: {}, details: {} })
  }
  const shape: FetchFailureShape = isRecord(failure) ? failure : {}
  const body: ErrorBodyShape = isRecord(shape.data) ? shape.data : {}
  const status = readStatus(shape, body)
  const details = isRecord(body.data) ? sanitizeDeep(body.data) : {}
  const serverMessage = typeof body.message === 'string' ? sanitizeText(body.message) : ''
  return new ApiError({
    status,
    code: typeof details.code === 'string' ? details.code : null,
    message: serverMessage || selectFallbackMessage(status, messages),
    fieldErrors: readFieldErrors(details),
    details,
  })
}
