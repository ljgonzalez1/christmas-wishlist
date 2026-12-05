import { PASSWORDS } from '../config/passwords'
import { isStrengthCategory, type StrengthCategory } from './categories'
import { DEFAULT_ENGINE_SETTINGS, ENGINE_IDS, type EngineId } from './engine-ids'
import { DEFAULT_PASSWORD_RULES, normalizePasswordRules, type PasswordRules } from './rule-config'

export const DEFAULT_MIN_CATEGORY: StrengthCategory = 'medium'

/** One strength heuristic: on/off and its weight in the soft minimum. */
export interface EngineSetting {
  enabled: boolean
  weight: number
}

/** The strength bar. Off (or every engine off) = no bar and no strength requirement. */
export interface StrengthSettings {
  enabled: boolean
  lambda: number
  minCategory: StrengthCategory
  engines: Record<EngineId, EngineSetting>
}

/**
 * Blocking password lists. `pwned` = Have I Been Pwned (k-anonymity, through the site), `topList` = the 1M most
 * common passwords (downloaded by the browser: heavy), `custom` = the admin's uploaded list (needs an upload).
 */
export interface DictionarySettings {
  enabled: boolean
  pwned: boolean
  topList: boolean
  custom: boolean
}

/** Members' password policy (the admin's own password is exempt). */
export interface PasswordPolicy {
  rules: PasswordRules
  strength: StrengthSettings
  dictionaries: DictionarySettings
}

/** Starting values (from .env on the server). */
export interface PasswordPolicyDefaults {
  lambda?: number
  minCategory?: string
  dictionaries?: boolean
}

function isWithin(value: number, range: { min: number, max: number }): boolean {
  return Number.isFinite(value) && value >= range.min && value <= range.max
}

function normalizeLambda(value: unknown, fallback: number): number {
  const lambda = Number(value)
  return value !== undefined && value !== null && isWithin(lambda, PASSWORDS.lambda) ? lambda : fallback
}

export const DEFAULT_DICTIONARY_SETTINGS: DictionarySettings = { enabled: true, pwned: true, topList: false, custom: false }

export function createDefaultPasswordPolicy(defaults: PasswordPolicyDefaults = {}): PasswordPolicy {
  return {
    rules: normalizePasswordRules(null, DEFAULT_PASSWORD_RULES),
    strength: {
      enabled: true,
      lambda: normalizeLambda(defaults.lambda, PASSWORDS.lambda.default),
      minCategory: isStrengthCategory(defaults.minCategory) ? defaults.minCategory : DEFAULT_MIN_CATEGORY,
      engines: structuredClone(DEFAULT_ENGINE_SETTINGS),
    },
    dictionaries: { ...DEFAULT_DICTIONARY_SETTINGS, enabled: defaults.dictionaries ?? DEFAULT_DICTIONARY_SETTINGS.enabled },
  }
}

type LooseRecord = Partial<Record<string, unknown>>
const readLooseRecord = (value: unknown): LooseRecord => (value && typeof value === 'object' ? value as LooseRecord : {})
const readFlag = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback)

function normalizeEngineSetting(raw: unknown, base: EngineSetting): EngineSetting {
  const source = readLooseRecord(raw)
  const weight = Number(source.weight)
  return { enabled: readFlag(source.enabled, base.enabled), weight: source.weight !== undefined && isWithin(weight, PASSWORDS.weight) ? weight : base.weight }
}

function normalizeStrength(raw: unknown, base: StrengthSettings): StrengthSettings {
  const source = readLooseRecord(raw)
  const engines = readLooseRecord(source.engines)
  return {
    enabled: readFlag(source.enabled, base.enabled),
    lambda: normalizeLambda(source.lambda, base.lambda),
    minCategory: isStrengthCategory(source.minCategory) ? source.minCategory : base.minCategory,
    engines: Object.fromEntries(ENGINE_IDS.map(id => [id, normalizeEngineSetting(engines[id], base.engines[id])])) as Record<EngineId, EngineSetting>,
  }
}

function normalizeDictionaries(raw: unknown, base: DictionarySettings): DictionarySettings {
  const source = readLooseRecord(raw)
  return {
    enabled: readFlag(source.enabled, base.enabled),
    pwned: readFlag(source.pwned, base.pwned),
    topList: readFlag(source.topList, base.topList),
    custom: readFlag(source.custom, base.custom),
  }
}

/** A stored or received policy made valid: anything missing or invalid takes the value from `base`. */
export function normalizePasswordPolicy(raw: unknown, base: PasswordPolicy): PasswordPolicy {
  const source = readLooseRecord(raw)
  return {
    rules: normalizePasswordRules(source.rules, base.rules),
    strength: normalizeStrength(source.strength, base.strength),
    dictionaries: normalizeDictionaries(source.dictionaries, base.dictionaries),
  }
}

/** Engines that take part in the bar (none = no bar). */
export function listActiveEngines(policy: PasswordPolicy): EngineId[] {
  return policy.strength.enabled ? ENGINE_IDS.filter(id => policy.strength.engines[id].enabled) : []
}

export function isStrengthBarShown(policy: PasswordPolicy): boolean {
  return listActiveEngines(policy).length > 0
}
