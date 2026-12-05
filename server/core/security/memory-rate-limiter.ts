import { TUNING } from '#shared/config/tuning'
import { RateLimitedError } from '../errors/app-errors'

interface WindowCounter {
  hits: number
  resetsAt: number
}

/** Upper bound of tracked keys, so a flood of distinct clients cannot exhaust memory. */
const MAX_TRACKED_KEYS = TUNING.serverCoreSecurityMemoryRateLimiter.MAX_TRACKED_KEYS
const counters = new Map<string, WindowCounter>()

function evictExpiredCounters(now: number): void {
  if (counters.size < MAX_TRACKED_KEYS) return
  for (const [key, counter] of counters) {
    if (counter.resetsAt <= now) counters.delete(key)
  }
  for (const key of counters.keys()) {
    if (counters.size < MAX_TRACKED_KEYS) break
    counters.delete(key)
  }
}

/**
 * Counts one hit in a fixed window kept in this process' memory.
 * @throws RateLimitedError when the key went over its limit (with the seconds left in the window).
 */
export function registerMemoryHit(key: string, limit: number, windowMs: number): void {
  const now = Date.now()
  evictExpiredCounters(now)
  const current = counters.get(key)
  const counter = current && current.resetsAt > now ? current : { hits: 0, resetsAt: now + windowMs }
  counter.hits++
  counters.set(key, counter)
  if (counter.hits > limit) throw new RateLimitedError(Math.max(1, Math.ceil((counter.resetsAt - now) / 1000)))
}
