import { PAGE_PATHS } from '#shared/constants/routes'
import { LANGUAGES, type Language } from '#shared/i18n/locale-codes'
import { getLanguage } from '#shared/i18n/locale-profiles'
import { getSiteIdentity } from '#server/modules/settings/site-identity-service'
import { getLastKnownDefaultLocale } from '#server/modules/settings/site-settings-service'
import { findCanonicalOrigin, getSiteText, type SiteText } from '#server/core/config/site-links'

/**
 * What search engines and AI crawlers may read. Everything depends on SITE_INDEXABLE (default false): a private
 * family site closes everything; an indexable one opens the public pages. Private data stays behind the session.
 */
export interface PublicPage {
  path: string
  priority: string
  changeFrequency: 'daily' | 'monthly'
}

export const PUBLIC_PAGES: readonly PublicPage[] = [
  { path: PAGE_PATHS.home, priority: '1.0', changeFrequency: 'daily' },
  { path: PAGE_PATHS.signIn, priority: '0.5', changeFrequency: 'monthly' },
  { path: PAGE_PATHS.createAccount, priority: '0.6', changeFrequency: 'monthly' },
  { path: PAGE_PATHS.about, priority: '0.4', changeFrequency: 'monthly' },
]

export function isSiteIndexable(): boolean {
  return getSiteIdentity().indexable
}

/** 16.11.1: AI crawlers may read the public pages (a switch of its own, only for an indexable site). */
export function isAiAllowed(): boolean {
  return getSiteIdentity().indexable && getSiteIdentity().allowAi
}

export function getSiteOrigin(): string {
  return findCanonicalOrigin()
}

/** The site's name and description, default language first. */
export function listSiteTexts(): SiteText[] {
  const main = getLanguage(getLastKnownDefaultLocale())
  return [main, ...LANGUAGES.filter((language: Language) => language !== main)].map(language => getSiteText(language))
}
