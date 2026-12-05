import { TUNING } from '../config/tuning'

const MIN_WORD_LENGTH = TUNING.sharedPasswordUserInputs.MIN_WORD_LENGTH
const MAX_WORDS = TUNING.sharedPasswordUserInputs.MAX_WORDS

/** Personal words the heuristics should treat as guessable (name, nickname, username, e-mail parts). */
export function collectUserInputs(...values: (string | null | undefined)[]): string[] {
  const words = new Set<string>()
  for (const value of values) {
    const lower = (value ?? '').toLowerCase().trim()
    if (lower.length >= MIN_WORD_LENGTH) words.add(lower)
    for (const part of lower.split(/[^a-z0-9áéíóúüñàâçèêëîïôùûœ]+/)) {
      if (part.length >= MIN_WORD_LENGTH) words.add(part)
    }
  }
  return [...words].slice(0, MAX_WORDS)
}
