import { getDatabase } from '../database/connection'
import { RateLimitedError } from '../errors/app-errors'

/**
 * Claims a cooldown: the action may happen at most once per interval for every key (e.g. one e-mail per address).
 * Persistent and serialised, so two simultaneous requests cannot both pass.
 * @throws RateLimitedError with the seconds left when any key is still cooling down.
 */
export async function claimCooldown(keys: string[], intervalSeconds: number): Promise<void> {
  const waitSeconds = await getDatabase().begin(async (transaction) => {
    await transaction`SELECT pg_advisory_xact_lock(hashtext('cooldowns'))`
    const [row] = await transaction<{ waitSeconds: number }[]>`
      SELECT COALESCE(MAX(CEIL(EXTRACT(EPOCH FROM (last_hit_at + make_interval(secs => ${intervalSeconds}) - now())))), 0)::int AS wait_seconds
      FROM cooldowns WHERE key = ANY(${keys}) AND last_hit_at > now() - make_interval(secs => ${intervalSeconds})`
    if ((row?.waitSeconds ?? 0) > 0) return row!.waitSeconds
    for (const key of keys) {
      await transaction`INSERT INTO cooldowns (key, last_hit_at) VALUES (${key}, now()) ON CONFLICT (key) DO UPDATE SET last_hit_at = now()`
    }
    return 0
  })
  if (waitSeconds > 0) throw new RateLimitedError(waitSeconds)
}
