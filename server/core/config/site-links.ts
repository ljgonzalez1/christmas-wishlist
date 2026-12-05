import type { Language } from '#shared/i18n/locale-codes'
import { buildDefaultSenderFor, findPreferredOrigin, isPublicOrigin } from '#shared/network/origins'
import { getNetworkSettings, getSeenPublicOrigin } from '#server/modules/infrastructure/network-settings-service'
import { getSiteIdentity } from '#server/modules/settings/site-identity-service'

/**
 * Absolute links (every link in e-mails, links that carry a token). Never taken from the Host header of the request
 * at hand. The site's address is, in order: the first PUBLIC exact frontend address of the setup (https first), the
 * public address the admin last opened the site at, any other exact frontend address (a local one), and last the
 * local fallback. So a list like ["http://localhost:3000", "https://lista.example.com", "*"] links to the public one.
 */
const FALLBACK_ORIGIN = 'http://localhost'

export function findCanonicalOrigin(): string {
  const preferred = findPreferredOrigin(getNetworkSettings().frontendOrigins)
  if (preferred && isPublicOrigin(preferred)) return preferred
  return getSeenPublicOrigin() ?? preferred ?? FALLBACK_ORIGIN
}

/** Whether links can be opened from outside (false: a local address, e.g. before the public one is known). */
export function hasPublicCanonicalOrigin(): boolean {
  return isPublicOrigin(findCanonicalOrigin())
}

/** Links that carry a token, and every link in e-mails (sign-in, go to the site, open the panel…). */
export function buildAppLink(path: string): string {
  return new URL(path, findCanonicalOrigin()).href
}

/** "no-reply@<canonical host>", or a placeholder domain when the site is reached by IP or a bare name. */
export function buildDefaultSenderAddress(): string {
  return buildDefaultSenderFor(new URL(findCanonicalOrigin()).hostname)
}

export interface SiteText {
  name: string
  description: string
}

/** Site name and description in a language (editable by the admin). */
export function getSiteText(language: Language): SiteText {
  const identity = getSiteIdentity()
  return { name: identity.name[language], description: identity.description[language] }
}
