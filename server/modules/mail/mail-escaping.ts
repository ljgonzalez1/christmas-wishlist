import { sanitizeText } from '#shared/text/sanitize-text'

/** Text for HTML: sanitised, then every markup character escaped. */
export function escapeHtml(value: string): string {
  return sanitizeText(value, { multiline: true })
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

export function cleanPlainText(value: string): string {
  return sanitizeText(value, { multiline: true })
}

/** Header values: one line, no quotes or angle brackets. */
export function cleanHeaderValue(value: string): string {
  return sanitizeText(value).replace(/[\r\n"<>]/g, '').slice(0, 160)
}
