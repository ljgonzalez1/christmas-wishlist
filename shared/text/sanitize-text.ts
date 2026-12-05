import { removeHiddenCharacters } from './invisible-characters'

export interface SanitizeTextOptions {
  /** Keep line breaks (at most one blank line in a row) */
  multiline?: boolean
}

function collapseWhitespace(text: string, multiline: boolean): string {
  if (!multiline) return text.replace(/\s+/g, ' ')
  return text.replace(/\r\n?/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
}

/** Free text typed by a person, cleaned. Never returns HTML: angle brackets are removed. */
export function sanitizeText(input: unknown, options: SanitizeTextOptions = {}): string {
  if (typeof input !== 'string') return ''
  const visible = removeHiddenCharacters(input).replace(/[<>]/g, '')
  return collapseWhitespace(visible, options.multiline === true).trim()
}

/** Length in characters (code points), not UTF-16 units. */
export function countCharacters(text: string): number {
  return Array.from(text).length
}
