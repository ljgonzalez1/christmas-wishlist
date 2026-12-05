import { CALIBRATIONS } from '../calibration'
import type { EngineId } from '../engine-ids'
import type { EngineResult } from '../evaluation-types'
import type { StrengthEngine } from './engine'
import { loadChaisserEngine } from './chaisser'
import { loadFastEntropyEngine } from './fast-entropy'
import { loadTaiEngine } from './tai'
import { loadZxcvbnCoreEngine } from './zxcvbn-core'
import { loadZxcvbnTsEngine } from './zxcvbn-ts'

/**
 * Engines load their library ON DEMAND (dynamic import): the heavy code only reaches the pages that evaluate new
 * passwords (inside Web Workers) and is loaded lazily on the server.
 */
const LOADERS: Record<EngineId, () => Promise<StrengthEngine>> = {
  zxcvbn_core: loadZxcvbnCoreEngine,
  zxcvbn_ts: loadZxcvbnTsEngine,
  chaisser: loadChaisserEngine,
  fast_entropy: loadFastEntropyEngine,
  tai: loadTaiEngine,
}

const loadedEngines = new Map<EngineId, Promise<StrengthEngine>>()

/** The engine, loaded once; a failed load is retried on the next call. */
export function loadEngine(id: EngineId): Promise<StrengthEngine> {
  const cached = loadedEngines.get(id)
  if (cached) return cached
  const loading = LOADERS[id]()
  loading.catch(() => loadedEngines.delete(id))
  loadedEngines.set(id, loading)
  return loading
}

function describeError(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 200)
}

/** One engine's calibrated result; technical failures become status "error" (never a score). */
export async function measureWithEngine(id: EngineId, password: string, userInputs: readonly string[] = []): Promise<EngineResult> {
  const startedAt = Date.now()
  try {
    const engine = await loadEngine(id)
    const measuredAt = Date.now()
    const reading = engine.measure(password, userInputs)
    return { id, status: 'ok', native: Math.round(reading.native * 1000) / 1000, score: CALIBRATIONS[id](reading.native), detail: reading.detail, elapsedMs: Date.now() - measuredAt }
  }
  catch (error) {
    return { id, status: 'error', native: null, score: null, error: describeError(error), elapsedMs: Date.now() - startedAt }
  }
}
