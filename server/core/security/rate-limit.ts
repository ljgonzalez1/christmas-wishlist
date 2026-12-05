import { TUNING } from '#shared/config/tuning'
import type { H3Event } from 'h3'
import { getAppConfig } from '../config/app-config'
import { getDatabase, hasDatabase } from '../database/connection'
import { RateLimitedError } from '../errors/app-errors'
import { getClientIp } from '../http/client-info'
import { describeError, logger } from '../logging/logger'
import { registerMemoryHit } from './memory-rate-limiter'

/** A named limit: at most `limit` hits per client within `windowMs`. */
export interface RateLimitRule {
  name: string
  limit: number
  windowMs: number
}

const MAX_KEY_LENGTH = TUNING.serverCoreSecurityRateLimit.MAX_KEY_LENGTH

function buildLimitKey(event: H3Event, rule: RateLimitRule, subject: string): string {
  return `${rule.name}:${getClientIp(event)}:${subject}`.slice(0, MAX_KEY_LENGTH)
}

function scaleLimit(rule: RateLimitRule): number {
  return rule.limit * getAppConfig().RATE_LIMIT_FACTOR
}

/**
 * Per-process limit (cheap; used for the coarse limit applied to every request).
 * @throws RateLimitedError when exceeded.
 */
export function enforceLocalRateLimit(event: H3Event, rule: RateLimitRule, subject = ''): void {
  registerMemoryHit(buildLimitKey(event, rule, subject), scaleLimit(rule), rule.windowMs)
}

/**
 * Limit shared by every app process (kept in PostgreSQL, survives restarts). When the database cannot record the
 * hit, this process' memory limiter takes over instead of failing the request.
 * @throws RateLimitedError when exceeded.
 */
/** When the shared limiter last fell back (warned once per rule and minute, not on every request) */
const lastFallbackWarning = new Map<string, number>()
const FALLBACK_WARNING_EVERY_MS = 60_000

function warnFallback(rule: RateLimitRule, error: unknown): void {
  const now = Date.now()
  if (now - (lastFallbackWarning.get(rule.name) ?? 0) < FALLBACK_WARNING_EVERY_MS) return
  lastFallbackWarning.set(rule.name, now)
  logger.warn('rate limit fell back to memory', { rule: rule.name, error: describeError(error) })
}

export async function enforceRateLimit(event: H3Event, rule: RateLimitRule, subject = ''): Promise<void> {
  const key = buildLimitKey(event, rule, subject)
  const limit = scaleLimit(rule)
  // Before the setup there is no database yet: the memory limiter is the expected one (nothing to warn about)
  if (!hasDatabase()) {
    registerMemoryHit(key, limit, rule.windowMs)
    return
  }
  let waitSeconds: number
  try {
    const [row] = await getDatabase()<{ waitSeconds: number }[]>`SELECT rate_hit(${key}, ${limit}, ${rule.windowMs}) AS wait_seconds`
    waitSeconds = row?.waitSeconds ?? 0
  }
  catch (error) {
    warnFallback(rule, error)
    registerMemoryHit(key, limit, rule.windowMs)
    return
  }
  if (waitSeconds > 0) throw new RateLimitedError(waitSeconds)
}
