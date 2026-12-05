/**
 * How the site reacts to a bad network (set by the admin). A member is "offline" after `offlineRetries` failed checks
 * `offlineRetrySeconds` apart: the site then runs from the copies saved on the device, with a red message that stays
 * open `offlineMessageMinutes` before shrinking to a thin bar. A check slower than `slowMs` (or a lost one) is a bad
 * connection: a yellow notice at most once every `slowNoticeMinutes`. A server that fails while the member's link is
 * fine is shown for `instabilitySeconds` only (the admin is notified).
 */
export interface ConnectivitySettings {
  offlineRetries: number
  offlineRetrySeconds: number
  offlineMessageMinutes: number
  instabilitySeconds: number
  slowMs: number
  slowNoticeMinutes: number
}

export const DEFAULT_CONNECTIVITY: ConnectivitySettings = {
  offlineRetries: 3, offlineRetrySeconds: 3, offlineMessageMinutes: 10, instabilitySeconds: 3, slowMs: 5000, slowNoticeMinutes: 5,
}

/** Allowed range of each value (inclusive). */
export const CONNECTIVITY_BOUNDS: Record<keyof ConnectivitySettings, readonly [number, number]> = {
  offlineRetries: [1, 10], offlineRetrySeconds: [1, 60], offlineMessageMinutes: [1, 120], instabilitySeconds: [1, 30],
  slowMs: [1000, 30_000], slowNoticeMinutes: [1, 60],
}

export function normalizeConnectivity(raw: unknown): ConnectivitySettings {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof ConnectivitySettings, unknown>>
  const settings = { ...DEFAULT_CONNECTIVITY }
  for (const key of Object.keys(DEFAULT_CONNECTIVITY) as (keyof ConnectivitySettings)[]) {
    const value = source[key]
    const [low, high] = CONNECTIVITY_BOUNDS[key]
    if (typeof value === 'number' && Number.isInteger(value) && value >= low && value <= high) settings[key] = value
  }
  return settings
}
