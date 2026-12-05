import { PASSWORDS } from '../config/passwords'

/** Character classes of the password rules and the technical limits that no policy can lift. */
export const PASSWORD_MAX_LENGTH = PASSWORDS.technicalMaxLength

/** Every symbol the admin can allow (one checkbox each): the keyboard's ASCII symbols, the space and a few more. */
export const SYMBOL_CATALOG = ' !"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~¡¿·ºª¬€£§'
/** Allowed by default: every ASCII symbol including the space and "&". Never listed to people. */
export const DEFAULT_ALLOWED_SYMBOLS = ' !"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~'

export const CHARACTER_CLASS_IDS = ['upper', 'lower', 'digit', 'symbol'] as const
export type CharacterClassId = typeof CHARACTER_CLASS_IDS[number]
export type CharacterClass = CharacterClassId | 'other'

/** Sorts characters into classes; a symbol counts only when it is allowed (otherwise it is "other"). */
export type CharacterClassifier = (character: string) => CharacterClass

export function createCharacterClassifier(allowedSymbols: string): CharacterClassifier {
  const symbols: ReadonlySet<string> = new Set(Array.from(allowedSymbols))
  return (character) => {
    if (character >= 'A' && character <= 'Z') return 'upper'
    if (character >= 'a' && character <= 'z') return 'lower'
    if (character >= '0' && character <= '9') return 'digit'
    return symbols.has(character) ? 'symbol' : 'other'
  }
}

/** Keeps only catalog symbols, once each, in catalog order. */
export function normalizeAllowedSymbols(raw: string): string {
  const requested = new Set(Array.from(raw))
  return Array.from(SYMBOL_CATALOG).filter(symbol => requested.has(symbol)).join('')
}

/** Control, line-separator and invisible format characters: never accepted, not even for the admin. */
// eslint-disable-next-line no-control-regex -- explicit list of invisible characters
export const HIDDEN_CHARACTER_PATTERN = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060-\u2064\uFEFF]/

/** How many characters of the class the password has ("AbC" → 2 upper). */
export function countClassCharacters(characters: readonly string[], characterClass: CharacterClassId, classify: CharacterClassifier): number {
  return characters.filter(character => classify(character) === characterClass).length
}

/** How many SEPARATE groups of the class there are: "12a3" has two groups of digits, "123" one. */
export function countClassGroups(characters: readonly string[], characterClass: CharacterClassId, classify: CharacterClassifier): number {
  return characters.filter((character, index) => classify(character) === characterClass
    && (index === 0 || classify(characters[index - 1]!) !== characterClass)).length
}

/** How many different characters of the class there are ("AAB" → 2). */
export function countDistinctClassCharacters(characters: readonly string[], characterClass: CharacterClassId, classify: CharacterClassifier): number {
  return new Set(characters.filter(character => classify(character) === characterClass)).size
}

/** Characters that are not accepted and were actually typed (each once, a few at most). */
export function findForbiddenCharacters(characters: readonly string[], classify: CharacterClassifier): string[] {
  const forbidden = characters.filter(character => classify(character) === 'other' && !HIDDEN_CHARACTER_PATTERN.test(character))
  return [...new Set(forbidden)].slice(0, PASSWORDS.forbiddenCharactersShown)
}

/** What the admin's own password must meet: 1–255 characters, nothing invisible. */
export function isTechnicallyValidPassword(password: unknown): password is string {
  if (typeof password !== 'string' || password.length === 0) return false
  return Array.from(password).length <= PASSWORD_MAX_LENGTH && !HIDDEN_CHARACTER_PATTERN.test(password)
}
