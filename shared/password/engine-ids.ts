export const ENGINE_IDS = ['zxcvbn_core', 'zxcvbn_ts', 'chaisser', 'fast_entropy', 'tai'] as const
export type EngineId = typeof ENGINE_IDS[number]

export const ENGINE_LABELS: Record<EngineId, string> = {
  zxcvbn_core: '@zxcvbn-ts/core',
  zxcvbn_ts: 'zxcvbn-ts',
  chaisser: '@chaisser/password-strength',
  fast_entropy: 'fast-password-entropy',
  tai: 'tai-password-strength',
}

/**
 * Defaults: the zxcvbn family (pattern-aware, the most realistic) leads; TAI adds a dictionary-aware entropy; the
 * @chaisser score is coarse, so it weighs little; the naive entropy of fast-password-entropy overrates patterns like
 * "Aaaa1111!!!!", so it starts off.
 */
export const DEFAULT_ENGINE_SETTINGS: Record<EngineId, { enabled: boolean, weight: number }> = {
  zxcvbn_core: { enabled: true, weight: 1 },
  zxcvbn_ts: { enabled: true, weight: 0.5 },
  tai: { enabled: true, weight: 0.5 },
  chaisser: { enabled: true, weight: 0.2 },
  fast_entropy: { enabled: false, weight: 0.15 },
}

export function isEngineId(value: unknown): value is EngineId {
  return typeof value === 'string' && (ENGINE_IDS as readonly string[]).includes(value)
}
