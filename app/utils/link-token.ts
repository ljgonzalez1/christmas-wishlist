import { TOKEN_PATTERN } from '#shared/text/identifiers'

/** The one-time token of an e-mailed link (the `?token=` value), or null when it is missing or malformed. */
export function readLinkToken(queryValue: unknown): string | null {
  return typeof queryValue === 'string' && TOKEN_PATTERN.test(queryValue) ? queryValue : null
}

/**
 * 16.9.0: an invitation's link carries its token after "#" (never sent to a server). Read once, removed from the
 * address bar, and sent in a request body. Null when the page was not opened from an invitation.
 */
export function takeInvitationToken(): string | null {
  const match = /^#invite=([A-Za-z0-9_-]{20,200})$/.exec(window.location.hash)
  if (window.location.hash.startsWith('#invite=')) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
  return match?.[1] ?? null
}
