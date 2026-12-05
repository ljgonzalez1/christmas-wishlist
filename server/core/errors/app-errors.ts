import type { MessageKey, MessageParams } from '#shared/i18n/message-types'

/** Machine-readable details sent with an error (field errors are deferred messages, translated at the boundary). */
export interface ErrorDetails {
  fieldErrors?: Record<string, string>
  retryAfter?: number
  status?: string
  maintenance?: boolean
  maintenanceMessage?: string | null
  /** When maintenance ends by itself (ISO 8601), if the admin set it */
  maintenanceUntil?: string | null
  /** A backup or a restore closed the site, not the admin (16.7.0) */
  maintenanceReason?: 'backup' | 'restore' | null
  systemUnstable?: boolean
  mustChangePassword?: boolean
  reason?: string
}

/**
 * An expected failure: status code + dictionary key. Services throw them; the API boundary translates the message
 * into the requester's language. Anything that is not an AppError is unexpected (logged and reported).
 */
export class AppError extends Error {
  readonly statusCode: number
  readonly messageKey: MessageKey
  readonly params: MessageParams | undefined
  readonly details: ErrorDetails

  constructor(statusCode: number, messageKey: MessageKey, params?: MessageParams, details: ErrorDetails = {}) {
    super(messageKey)
    this.name = 'AppError'
    this.statusCode = statusCode
    this.messageKey = messageKey
    this.params = params
    this.details = details
  }
}

export class BadRequestError extends AppError {
  constructor(messageKey: MessageKey = 'errors.badRequest', params?: MessageParams) {
    super(400, messageKey, params)
  }
}

export class UnauthorizedError extends AppError {
  constructor(messageKey: MessageKey = 'errors.loginRequired', details: ErrorDetails = {}) {
    super(401, messageKey, undefined, details)
  }
}

export class ForbiddenError extends AppError {
  constructor(messageKey: MessageKey = 'errors.forbidden', details: ErrorDetails = {}) {
    super(403, messageKey, undefined, details)
  }
}

export class NotFoundError extends AppError {
  constructor(messageKey: MessageKey = 'errors.notFound') {
    super(404, messageKey)
  }
}

export class ConflictError extends AppError {
  constructor(messageKey: MessageKey, params?: MessageParams, details: ErrorDetails = {}) {
    super(409, messageKey, params, details)
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(messageKey: MessageKey = 'common.fileTooLarge') {
    super(413, messageKey)
  }
}

export class UnsupportedMediaTypeError extends AppError {
  constructor(messageKey: MessageKey) {
    super(415, messageKey)
  }
}

/** Several deferred messages for one field (translated one by one at the boundary). */
export function combineFieldMessages(messages: string[]): string {
  return messages.join('\n')
}

/** 422 with per-field deferred messages. */
export class ValidationError extends AppError {
  constructor(fieldErrors: Record<string, string>, messageKey: MessageKey = 'errors.checkForm') {
    super(422, messageKey, undefined, { fieldErrors })
  }
}

/** Well-formed input whose content cannot be used (a broken image, a list without words…). */
export class UnprocessableContentError extends AppError {
  constructor(messageKey: MessageKey, params?: MessageParams) {
    super(422, messageKey, params)
  }
}

export class LockedError extends AppError {
  constructor(messageKey: MessageKey, params?: MessageParams) {
    super(423, messageKey, params)
  }
}

export class RateLimitedError extends AppError {
  constructor(retryAfterSeconds: number) {
    super(429, 'errors.rateLimited', { seconds: retryAfterSeconds }, { retryAfter: retryAfterSeconds })
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(messageKey: MessageKey = 'errors.systemUnstable', details: ErrorDetails = { systemUnstable: true }) {
    super(503, messageKey, undefined, details)
  }
}

export class UpstreamError extends AppError {
  constructor(messageKey: MessageKey = 'errors.upstream', params?: MessageParams) {
    super(502, messageKey, params)
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError
}
