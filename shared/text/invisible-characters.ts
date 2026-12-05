/** Characters never kept in user input: C0/C1 controls (except tab and line breaks) and invisible marks. */

// eslint-disable-next-line no-control-regex -- explicit list of control characters to remove
export const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g

/** Zero-width characters, bidirectional overrides (Trojan Source), BOM, fillers. */
// eslint-disable-next-line no-misleading-character-class -- explicit list of invisible characters to remove
export const INVISIBLE_CHARACTERS = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\u3164\uFE00-\uFE0E\uFEFF\uFFA0\uFFF0-\uFFFB]/g

/** NFC text without control or invisible characters (not trimmed). */
export function removeHiddenCharacters(input: string): string {
  return input.normalize('NFC').replace(CONTROL_CHARACTERS, '').replace(INVISIBLE_CHARACTERS, '')
}
