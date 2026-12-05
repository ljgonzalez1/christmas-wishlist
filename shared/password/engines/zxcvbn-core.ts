import { regionalNames, regionalPetNames, regionalVocabulary } from '../regional-words'
import type { EngineReading, StrengthEngine } from './engine'
import { prefixDictionaryKeys, readFiniteNumber, readModule, roundTo, type ModuleShape } from './module-interop'

type CheckFunction = (password: string, userInputs?: string[]) => unknown

/** A language pack exports its data either as named exports or as a default object. */
function readLanguagePack(imported: unknown): ModuleShape {
  const moduleShape = readModule(imported)
  return moduleShape.dictionary ? moduleShape : readModule(moduleShape.default)
}

function readCoreModule(imported: unknown): ModuleShape {
  const moduleShape = readModule(imported)
  return moduleShape.zxcvbn || moduleShape.ZxcvbnFactory ? moduleShape : readModule(moduleShape.default)
}

async function loadOptions(): Promise<ModuleShape> {
  const [common, english, spanish, portuguese, french] = await Promise.all([
    import('@zxcvbn-ts/language-common'), import('@zxcvbn-ts/language-en'), import('@zxcvbn-ts/language-es-es'),
    import('@zxcvbn-ts/language-pt-br'), import('@zxcvbn-ts/language-fr'),
  ]).then(packs => packs.map(readLanguagePack))
  return {
    translations: english!.translations,
    graphs: common!.adjacencyGraphs,
    useLevenshteinDistance: true,
    dictionary: {
      ...prefixDictionaryKeys('common', common!.dictionary),
      ...prefixDictionaryKeys('en', english!.dictionary),
      ...prefixDictionaryKeys('es', spanish!.dictionary),
      ...prefixDictionaryKeys('pt', portuguese!.dictionary),
      ...prefixDictionaryKeys('fr', french!.dictionary),
      regionalNames, regionalPetNames, regionalVocabulary,
    },
  }
}

/** v4 builds an instance per configuration; v3 configures a global and exposes zxcvbn(). */
function createCheck(core: ModuleShape, options: ModuleShape): CheckFunction {
  const Factory = core.ZxcvbnFactory as (new (configuration: ModuleShape) => { check: CheckFunction }) | undefined
  if (typeof Factory === 'function') {
    const instance = new Factory(options)
    return (password, userInputs) => instance.check(password, userInputs)
  }
  const globalOptions = readModule(core.zxcvbnOptions)
  if (typeof core.zxcvbn !== 'function' || typeof globalOptions.setOptions !== 'function') throw new Error('@zxcvbn-ts/core: unsupported API')
  ;(globalOptions.setOptions as (configuration: ModuleShape) => void)(options)
  return core.zxcvbn as CheckFunction
}

function readGuessesLog10(result: ModuleShape): number {
  return result.guessesLog10 !== undefined ? readFiniteNumber(result.guessesLog10, 'guessesLog10') : Math.log10(readFiniteNumber(result.guesses, 'guesses'))
}

/** 01 · @zxcvbn-ts/core with the common/en/es-es/pt-br/fr packs and regional dictionaries → log10(guesses). */
export async function loadZxcvbnCoreEngine(): Promise<StrengthEngine> {
  const [core, options] = await Promise.all([import('@zxcvbn-ts/core').then(readCoreModule), loadOptions()])
  const check = createCheck(core, options)
  return {
    measure(password, userInputs): EngineReading {
      const result = readModule(check(password, [...userInputs]))
      const native = readGuessesLog10(result)
      return { native, detail: { ownScore: typeof result.score === 'number' ? result.score : null, log10Guesses: roundTo(native, 2) } }
    },
  }
}
