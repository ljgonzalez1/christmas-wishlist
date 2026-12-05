import { removeHiddenCharacters } from '#shared/text/invisible-characters'

/** What typing or pasting left in a field once cleaned, and where the caret goes. */
export interface CleanedInput {
  value: string
  caret: number | null
  hasChanged: boolean
}

const MARKUP_CHARACTERS = /[<>]/g

function cleanText(text: string): string {
  return removeHiddenCharacters(text).replace(MARKUP_CHARACTERS, '')
}

/**
 * The same cleaning the server applies to free text (control and invisible characters, angle brackets, NFC), done
 * while typing so people see what will be saved. The caret stays after the same visible character.
 */
export function cleanTypedInput(value: string, caret: number | null): CleanedInput {
  const cleaned = cleanText(value)
  if (cleaned === value) return { value, caret, hasChanged: false }
  return { value: cleaned, caret: caret === null ? null : cleanText(value.slice(0, caret)).length, hasChanged: true }
}

const CLEANED_INPUT_TYPES: ReadonlySet<string> = new Set(['text', 'search', 'email', 'url', 'tel', ''])

/** Text fields cleaned live; passwords and fields marked data-raw keep exactly what was typed. */
export function isCleanableField(target: EventTarget | null): target is HTMLInputElement | HTMLTextAreaElement {
  if (typeof HTMLTextAreaElement !== 'undefined' && target instanceof HTMLTextAreaElement) return !target.hasAttribute('data-raw')
  if (typeof HTMLInputElement === 'undefined' || !(target instanceof HTMLInputElement)) return false
  return CLEANED_INPUT_TYPES.has(target.type) && !target.hasAttribute('data-raw') && target.autocomplete !== 'one-time-code'
}
