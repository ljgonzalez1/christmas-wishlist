import type { H3Event } from 'h3'

/**
 * A page opened by a person (a click or tap in a mail client or a browser), not by a link scanner, a preview or a
 * prefetch: browsers mark user-activated navigations with Fetch Metadata (Chrome, Edge, Firefox, Safari 16.4+).
 */
export function isUserActivatedNavigation(event: H3Event): boolean {
  const purpose = `${getRequestHeader(event, 'sec-purpose') ?? ''} ${getRequestHeader(event, 'purpose') ?? ''}`
  if (purpose.includes('prefetch') || purpose.includes('prerender')) return false
  return getRequestHeader(event, 'sec-fetch-mode') === 'navigate'
    && getRequestHeader(event, 'sec-fetch-dest') === 'document'
    && getRequestHeader(event, 'sec-fetch-user') === '?1'
}
