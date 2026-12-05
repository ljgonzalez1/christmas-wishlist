import { isDatabaseUnavailable, isTransientConflict } from '../errors/database-errors'
import { ServiceUnavailableError } from '../errors/app-errors'
import { logger } from '../logging/logger'

const RETRY_DELAYS_MS = [100, 400, 1200]

function waitFor(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds))
}

function isRetryable(error: unknown): boolean {
  return isDatabaseUnavailable(error) || isTransientConflict(error)
}

/**
 * Runs a database operation, retrying a few times (100 ms, 400 ms, 1.2 s) when the database is briefly unreachable
 * or two transactions collided. Only then does the request fail, as "system unstable" (503).
 */
export async function runWithDatabaseRetry<TResult>(operation: () => Promise<TResult>, label: string): Promise<TResult> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await operation()
    }
    catch (error) {
      const retryable = isRetryable(error)
      if (!retryable || attempt >= RETRY_DELAYS_MS.length) {
        if (isDatabaseUnavailable(error)) throw new ServiceUnavailableError()
        throw error
      }
      logger.warn('database operation retried', { label, attempt: attempt + 1 })
      await waitFor(RETRY_DELAYS_MS[attempt]!)
    }
  }
}
