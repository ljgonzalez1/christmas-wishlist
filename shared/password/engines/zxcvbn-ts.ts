import type { EngineReading, StrengthEngine } from './engine'
import { readCommonJsExport, readFiniteNumber, readModule, roundTo } from './module-interop'

type ZxcvbnFunction = (password: string, userInputs?: string[]) => unknown

function findZxcvbnFunction(imported: unknown): ZxcvbnFunction {
  const moduleShape = readModule(imported)
  const candidate = [moduleShape.default, moduleShape.zxcvbn, readCommonJsExport(imported)].find(value => typeof value === 'function')
  if (!candidate) throw new Error('zxcvbn-ts: unsupported API')
  return candidate as ZxcvbnFunction
}

/** 02 · zxcvbn-ts (port of the original zxcvbn with bundled dictionaries) → log10(guesses). */
export async function loadZxcvbnTsEngine(): Promise<StrengthEngine> {
  const zxcvbn = findZxcvbnFunction(await import('zxcvbn-ts'))
  return {
    measure(password, userInputs): EngineReading {
      const result = readModule(zxcvbn(password, [...userInputs]))
      const logGuesses = result.guesses_log10 ?? result.guessesLog10
      const native = logGuesses !== undefined ? readFiniteNumber(logGuesses, 'guesses_log10') : Math.log10(readFiniteNumber(result.guesses, 'guesses'))
      return { native, detail: { ownScore: typeof result.score === 'number' ? result.score : null, log10Guesses: roundTo(native, 2) } }
    },
  }
}
