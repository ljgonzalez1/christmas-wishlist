import type { H3Event } from 'h3'

/** Small self-contained HTML pages served outside the Nuxt app (review links, the logs page): no scripts at all. */
export interface PlainPage {
  status: number
  language: string
  title: string
  /** Already-escaped HTML */
  body: string
  stylesheet: string
  /** Form posts allowed to this same origin */
  allowsForms?: boolean
}

export function escapeMarkup(text: string): string {
  return text.replace(/[&<>"']/g, character => `&#${character.charCodeAt(0)};`)
}

export function sendPlainPage(event: H3Event, page: PlainPage): string {
  setResponseStatus(event, page.status)
  setResponseHeaders(event, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'no-referrer',
    'x-robots-tag': 'noindex, nofollow',
    'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action ${page.allowsForms ? '\'self\'' : '\'none\''}`,
  })
  return `<!doctype html><html lang="${escapeMarkup(page.language)}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>${escapeMarkup(page.title)}</title><style>${page.stylesheet}</style></head><body><main>${page.body}</main></body></html>`
}
