import type { EngineReading, StrengthEngine } from './engine'
import { readCommonJsExport, readFiniteNumber, readModule, roundTo, type ModuleShape } from './module-interop'

const COMMON_PASSWORD_CEILING_BITS = 10

function createTester(tai: ModuleShape): ModuleShape {
  const Tester = tai.PasswordStrength as (new () => ModuleShape) | undefined
  if (typeof Tester !== 'function') throw new Error('tai-password-strength: unsupported API')
  const tester = new Tester()
  if (tai.commonPasswords && typeof tester.addCommonPasswords === 'function') (tester.addCommonPasswords as (list: unknown) => void).call(tester, tai.commonPasswords)
  if (tai.trigraphs && typeof tester.addTrigraphMap === 'function') (tester.addTrigraphMap as (map: unknown) => void).call(tester, tai.trigraphs)
  if (typeof tester.check !== 'function') throw new Error('tai-password-strength: no check()')
  return tester
}

/** 05 · tai-password-strength (its common list + trigraph map) → trigraph entropy in bits. */
export async function loadTaiEngine(): Promise<StrengthEngine> {
  const tester = createTester(readModule(readCommonJsExport(await import('tai-password-strength'))))
  const check = tester.check as (password: string) => unknown
  return {
    measure(password): EngineReading {
      const result = readModule(check.call(tester, password))
      const bits = readFiniteNumber(typeof result.trigraphEntropyBits === 'number' ? result.trigraphEntropyBits : result.nistEntropyBits, 'bits')
      const common = result.commonPassword === true
      const native = common ? Math.min(bits, COMMON_PASSWORD_CEILING_BITS) : bits
      return { native, detail: { label: typeof result.strengthCode === 'string' ? result.strengthCode : null, entropyBits: roundTo(native, 1), common } }
    },
  }
}
