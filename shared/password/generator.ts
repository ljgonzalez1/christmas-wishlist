import { TUNING } from '../config/tuning'
import type { CharacterClassId } from './characters'
import { DEFAULT_PASSWORD_RULES, type PasswordRules } from './rule-config'
import { resolveClassRequirement } from './requirements'
import { checkPasswordRules } from './rules'

const LOWER_POOL = 'abcdefghijkmnopqrstuvwxyz'
const UPPER_POOL = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const DIGIT_POOL = '23456789'
const PREFERRED_SYMBOLS = '!#%*+=?@&$-_.'
const MAX_ATTEMPTS = TUNING.sharedPasswordGenerator.MAX_ATTEMPTS

function pickRandomIndex(length: number): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! % length
}

function pickFrom(pool: string): string {
  const characters = Array.from(pool)
  return characters[pickRandomIndex(characters.length)]!
}

/** Fisher–Yates shuffle with the CSPRNG (a new array). */
function shuffleItems<TItem>(items: readonly TItem[]): TItem[] {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = pickRandomIndex(index + 1)
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex]!, shuffled[index]!]
  }
  return shuffled
}

/** The symbols to draw from: the allowed ones, preferring the easy-to-type ones (never the space). */
function selectSymbolPool(rules: PasswordRules): string {
  const allowed = Array.from(rules.allowedSymbols).filter(symbol => symbol !== ' ')
  const preferred = allowed.filter(symbol => PREFERRED_SYMBOLS.includes(symbol))
  return (preferred.length >= 2 ? preferred : allowed).join('')
}

function selectPool(classId: CharacterClassId, rules: PasswordRules): string {
  if (classId === 'upper') return UPPER_POOL
  if (classId === 'digit') return DIGIT_POOL
  if (classId === 'symbol') return selectSymbolPool(rules)
  return LOWER_POOL
}

/** Characters of a class, all different while the pool allows it. */
function drawClassCharacters(classId: CharacterClassId, count: number, rules: PasswordRules): string[] {
  const pool = shuffleItems(Array.from(selectPool(classId, rules)))
  return Array.from({ length: count }, (_unused, index) => pool[index % pool.length] ?? '')
}

/** A random arrangement of the required characters padded with lowercase letters up to a length in range. */
function composeCandidate(rules: PasswordRules): string {
  const required = (['upper', 'digit', 'symbol', 'lower'] as const).flatMap((classId) => {
    const requirement = resolveClassRequirement(classId, rules.classes[classId])
    return requirement ? drawClassCharacters(classId, requirement.minimum, rules) : []
  })
  const targetLength = Math.max(rules.length.minimum, required.length)
  const padding = Array.from({ length: Math.max(0, targetLength - required.length) }, () => pickFrom(LOWER_POOL))
  return shuffleItems([...required, ...padding]).join('')
}

/**
 * A random password that meets the given rules (the "Generate" button). Uses the platform's CSPRNG and retries
 * until the arrangement also meets the position rules (edges, "not all together").
 */
export function generatePassword(rules: PasswordRules = DEFAULT_PASSWORD_RULES): string {
  let candidate = composeCandidate(rules)
  for (let attempt = 1; attempt < MAX_ATTEMPTS && !checkPasswordRules(candidate, { rules }).passed; attempt++) candidate = composeCandidate(rules)
  return candidate
}
