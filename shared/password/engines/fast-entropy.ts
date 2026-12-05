import type { EngineReading, StrengthEngine } from './engine'
import { readCommonJsExport, readFiniteNumber, roundTo } from './module-interop'

/** 04 · fast-password-entropy → character-set entropy in bits (optimistic, hence its low weight). */
export async function loadFastEntropyEngine(): Promise<StrengthEngine> {
  const computeEntropy = readCommonJsExport(await import('fast-password-entropy'))
  if (typeof computeEntropy !== 'function') throw new Error('fast-password-entropy: unsupported API')
  return {
    measure(password): EngineReading {
      const native = readFiniteNumber((computeEntropy as (text: string) => unknown)(password), 'bits')
      return { native, detail: { entropyBits: roundTo(native, 1) } }
    },
  }
}
