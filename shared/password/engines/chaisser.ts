import type { EngineReading, StrengthEngine } from './engine'
import { readFiniteNumber, readModule, roundTo } from './module-interop'

type CheckStrength = (password: string) => unknown

/** 03 · @chaisser/password-strength → its own 0–100 score. */
export async function loadChaisserEngine(): Promise<StrengthEngine> {
  const moduleShape = readModule(await import('@chaisser/password-strength'))
  const checkStrength = moduleShape.checkStrength ?? readModule(moduleShape.default).checkStrength
  if (typeof checkStrength !== 'function') throw new Error('@chaisser/password-strength: unsupported API')
  return {
    measure(password): EngineReading {
      const result = readModule((checkStrength as CheckStrength)(password))
      const native = readFiniteNumber(result.score, 'score')
      if (native < 0 || native > 100) throw new Error('score out of range')
      const entropy = typeof result.entropy === 'number' ? roundTo(result.entropy, 1) : null
      return { native, detail: { label: typeof result.strength === 'string' ? result.strength : null, entropyBits: entropy } }
    },
  }
}
