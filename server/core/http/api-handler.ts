import type { H3Event } from 'h3'
import { sanitizeDeep } from '#shared/text/deep-sanitize'
import { reportUnexpectedError } from '../alerts/error-reporting'
import { AppError, ServiceUnavailableError } from '../errors/app-errors'
import { isDatabaseUnavailable } from '../errors/database-errors'
import { translateFieldErrors, translateForRequest } from '../i18n/request-translation'
import { runWriteOnce } from './request-replay'

const STATUS_TEXTS: Record<number, string> = {
  400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 409: 'Conflict', 413: 'Payload Too Large',
  415: 'Unsupported Media Type', 421: 'Misdirected Request', 422: 'Unprocessable Entity', 423: 'Locked', 429: 'Too Many Requests',
  500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable',
}

function isHttpError(error: unknown): error is { statusCode: number } {
  return !!error && typeof error === 'object' && typeof (error as { statusCode?: unknown }).statusCode === 'number'
}

/** An AppError as an HTTP error: translated message, `data.code` = dictionary key for API clients. */
function convertAppError(event: H3Event, error: AppError) {
  const { fieldErrors, ...details } = error.details
  if (details.retryAfter) setResponseHeader(event, 'retry-after', details.retryAfter)
  // The service worker answers members from their saved copies while the site is closed
  if (details.maintenance) setResponseHeader(event, 'x-ln-maintenance', '1')
  return createError({
    cause: error,
    statusCode: error.statusCode,
    statusMessage: STATUS_TEXTS[error.statusCode] ?? 'Error',
    message: translateForRequest(event, error.messageKey, error.params),
    data: { code: error.messageKey, ...error.params, ...details, ...(fieldErrors ? { fieldErrors: translateFieldErrors(event, fieldErrors) } : {}) },
  })
}

/**
 * Maps whatever a handler threw to an HTTP error: expected failures keep their status; an unreachable database is
 * "system unstable" (503); anything else is logged, reported to the admin and answered with a generic 500.
 */
export function convertToHttpError(event: H3Event, error: unknown) {
  if (error instanceof AppError) return convertAppError(event, error)
  if (isDatabaseUnavailable(error)) return convertAppError(event, new ServiceUnavailableError())
  if (isHttpError(error) && error.statusCode < 500) return error
  reportUnexpectedError(error, { method: event.method, path: event.path })
  return convertAppError(event, new AppError(500, 'errors.unexpected'))
}

export interface ApiHandlerOptions {
  /**
   * 16.10.3: a write that creates something (a gift, a photo, a reservation…) is applied once per request key: sent
   * again (its answer was lost), it gets the first answer instead of creating it twice (request-replay.ts).
   */
  once?: boolean
}

/**
 * An API route: the handler returns the response body, cleaned before it leaves (every string, link fields checked);
 * every failure goes through convertToHttpError. Responses are private and never cached unless the handler says so.
 */
export function defineApiHandler<TResult>(handler: (event: H3Event) => Promise<TResult>, options: ApiHandlerOptions = {}) {
  return defineEventHandler(async (event: H3Event) => {
    try {
      const result = options.once ? await runWriteOnce(event, () => handler(event)) : await handler(event)
      if (!getResponseHeader(event, 'cache-control')) setResponseHeader(event, 'cache-control', 'private, no-store')
      // JSON data is cleaned; text and binary bodies (word lists, files) are sent exactly as built
      return typeof result === 'object' && result !== null ? sanitizeDeep(result) : result
    }
    catch (error) {
      throw convertToHttpError(event, error)
    }
  })
}

/** Private responses that must never be cached. */
export function preventCaching(event: H3Event): void {
  setResponseHeader(event, 'cache-control', 'private, no-store')
}
