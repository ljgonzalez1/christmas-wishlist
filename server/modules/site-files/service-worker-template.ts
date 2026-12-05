/** The placeholders of sw-template.txt: each must appear exactly once (v12 also replaced a mention in a comment,
 *  left the real one in the code and the worker failed to start). */
const PLACEHOLDERS = { deployment: '\'__LN_DEPLOYMENT__\'', precache: '__LN_PRECACHE__', addresses: '__LN_ADDRESSES__' } as const

export function fillServiceWorkerTemplate(template: string, values: Record<keyof typeof PLACEHOLDERS, string>): string | null {
  let body = template
  for (const [name, token] of Object.entries(PLACEHOLDERS) as [keyof typeof PLACEHOLDERS, string][]) {
    if (body.split(token).length !== 2) return null
    body = body.replace(token, () => values[name])
  }
  return body
}
