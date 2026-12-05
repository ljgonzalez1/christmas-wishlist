import { describeError, logger, type LogFields } from './logger'

/**
 * A handler for a failure the operation survives on purpose (a best-effort clean-up, a non-essential record):
 * the operation goes on, but the cause stays in the log with its context instead of vanishing (16.13.1).
 */
export function warnOnFailure(message: string, fields: LogFields = {}): (error: unknown) => void {
  return (error: unknown) => logger.warn(message, { ...fields, error: describeError(error) })
}

/** Like warnOnFailure, for a failure that needs the admin's attention even though the operation already failed. */
export function alertOnFailure(message: string, fields: LogFields = {}): (error: unknown) => void {
  return (error: unknown) => logger.error(message, { ...fields, error: describeError(error) })
}
