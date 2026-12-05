import { PASSWORDS } from '../config/passwords'
import { CHARACTER_CLASS_IDS, DEFAULT_ALLOWED_SYMBOLS, normalizeAllowedSymbols, PASSWORD_MAX_LENGTH, type CharacterClassId } from './characters'

/** One character class of the policy, as the admin configures it. */
export interface CharacterClassRule {
  /** The class is required at all */
  required: boolean
  /** Characters of the class required (at least 1) */
  minimum: number
  /** With a minimum of 2 or more: at least two of them must be different */
  requireDistinct: boolean
  /** With a minimum of 2 or more: not all of them together (at least once another character sits between two) */
  requireSeparated: boolean
  /** Listed to people before they type; otherwise it only appears when broken */
  showUpfront: boolean
}

export interface LengthRule {
  minimum: number
  maximum: number
  showUpfront: boolean
}

/** A yes/no rule that can be told upfront or only when broken. */
export interface ToggleRule {
  enabled: boolean
  showUpfront: boolean
}

/** The members' password rules. Checked only when a password is CREATED: stored passwords always sign in. */
export interface PasswordRules {
  length: LengthRule
  classes: Record<CharacterClassId, CharacterClassRule>
  /** The symbols that count (one checkbox each in the admin); never listed to people */
  allowedSymbols: string
  /** Only A–Z, a–z, 0–9 and the allowed symbols (anything else is named when typed) */
  onlyAcceptedCharacters: boolean
  /** No symbol as the first or the last character */
  noSymbolAtEdges: ToggleRule
  /** No uppercase letter as the first character */
  noUppercaseFirst: ToggleRule
  /** The password cannot be the person's e-mail address */
  notEmail: ToggleRule
}

/** Settings that cannot all hold at once (the admin's editor and the server both refuse them). */
export type RuleContradiction = 'maximumBelowMinimum' | 'classesExceedMaximum' | 'notEnoughSymbolsAllowed'

const createDefaultClassRule = (): CharacterClassRule => ({
  required: true, minimum: PASSWORDS.defaultClassMinimum, requireDistinct: true, requireSeparated: true, showUpfront: true,
})

export const DEFAULT_PASSWORD_RULES: PasswordRules = {
  length: { minimum: PASSWORDS.defaultMinimumLength, maximum: PASSWORDS.defaultMaximumLength, showUpfront: true },
  classes: { upper: createDefaultClassRule(), lower: createDefaultClassRule(), digit: createDefaultClassRule(), symbol: createDefaultClassRule() },
  allowedSymbols: DEFAULT_ALLOWED_SYMBOLS,
  onlyAcceptedCharacters: true,
  noSymbolAtEdges: { enabled: true, showUpfront: true },
  noUppercaseFirst: { enabled: true, showUpfront: true },
  notEmail: { enabled: true, showUpfront: false },
}

type LooseRecord = Partial<Record<string, unknown>>
const readLooseRecord = (value: unknown): LooseRecord => (value && typeof value === 'object' ? value as LooseRecord : {})
const readFlag = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback)

function readCount(value: unknown, fallback: number, minimum: number, maximum: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= minimum && value <= maximum ? value : fallback
}

function normalizeClassRule(raw: unknown, base: CharacterClassRule): CharacterClassRule {
  const source = readLooseRecord(raw)
  return {
    required: readFlag(source.required, base.required),
    minimum: readCount(source.minimum, base.minimum, 1, PASSWORDS.classMinimumMax),
    requireDistinct: readFlag(source.requireDistinct, base.requireDistinct),
    requireSeparated: readFlag(source.requireSeparated, base.requireSeparated),
    showUpfront: readFlag(source.showUpfront, base.showUpfront),
  }
}

function normalizeToggleRule(raw: unknown, base: ToggleRule): ToggleRule {
  const source = readLooseRecord(raw)
  return { enabled: readFlag(source.enabled, base.enabled), showUpfront: readFlag(source.showUpfront, base.showUpfront) }
}

function normalizeLengthRule(raw: unknown, base: LengthRule): LengthRule {
  const source = readLooseRecord(raw)
  const minimum = readCount(source.minimum, base.minimum, 1, PASSWORDS.lengthMinimumMax)
  return {
    minimum,
    maximum: readCount(source.maximum, Math.max(base.maximum, minimum), minimum, PASSWORD_MAX_LENGTH),
    showUpfront: readFlag(source.showUpfront, base.showUpfront),
  }
}

/** Stored or received rules made valid: anything missing or invalid takes the value from `base`. */
export function normalizePasswordRules(raw: unknown, base: PasswordRules): PasswordRules {
  const source = readLooseRecord(raw)
  const classes = readLooseRecord(source.classes)
  return {
    length: normalizeLengthRule(source.length, base.length),
    classes: Object.fromEntries(CHARACTER_CLASS_IDS.map(classId => [classId, normalizeClassRule(classes[classId], base.classes[classId])])) as Record<CharacterClassId, CharacterClassRule>,
    allowedSymbols: typeof source.allowedSymbols === 'string' ? normalizeAllowedSymbols(source.allowedSymbols) : base.allowedSymbols,
    onlyAcceptedCharacters: readFlag(source.onlyAcceptedCharacters, base.onlyAcceptedCharacters),
    noSymbolAtEdges: normalizeToggleRule(source.noSymbolAtEdges, base.noSymbolAtEdges),
    noUppercaseFirst: normalizeToggleRule(source.noUppercaseFirst, base.noUppercaseFirst),
    notEmail: normalizeToggleRule(source.notEmail, base.notEmail),
  }
}

/** Characters the class rules force at least (required classes only). */
export function sumRequiredClassMinimums(rules: PasswordRules): number {
  return CHARACTER_CLASS_IDS.reduce((total, classId) => total + (rules.classes[classId].required ? rules.classes[classId].minimum : 0), 0)
}

/** What makes the rules impossible to meet (empty = consistent). */
export function findRuleContradictions(rules: PasswordRules): RuleContradiction[] {
  const contradictions: RuleContradiction[] = []
  if (rules.length.maximum < rules.length.minimum) contradictions.push('maximumBelowMinimum')
  if (sumRequiredClassMinimums(rules) > rules.length.maximum) contradictions.push('classesExceedMaximum')
  const symbolRule = rules.classes.symbol
  const symbolsNeeded = symbolRule.minimum >= 2 && symbolRule.requireDistinct ? 2 : 1
  if (symbolRule.required && Array.from(rules.allowedSymbols).length < symbolsNeeded) contradictions.push('notEnoughSymbolsAllowed')
  return contradictions
}
