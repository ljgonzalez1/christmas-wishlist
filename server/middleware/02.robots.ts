import { getSiteIdentity } from '#server/modules/settings/site-identity-service'
import { getLastKnownDefaultLocale } from '#server/modules/settings/site-settings-service'
import { classifyBot, isAiCrawler, NO_AI_HEADER, ROBOTS_HEADER } from '#server/modules/site-files/bot-detection'
import { buildEmptyBotPage, buildSocialPreviewPage } from '#server/modules/site-files/bot-pages'
import { isAiAllowed, isSiteIndexable } from '#server/modules/site-files/public-pages'

/**
 * Robots policy. Private site (default): every response says noindex/noai; crawlers get an empty page (403 on the
 * API, the buckets and /_nuxt; paths here are the internal ones every public entry is renamed to); social preview
 * bots only get generic Open Graph tags. The system's files (assets bucket) always pass. 16.11.1: an indexable site
 * may still keep AI crawlers out (its own switch): every response then says noai, and with "block bots" they get the
 * empty page like a private site's crawlers.
 */
const ALWAYS_PUBLIC_PATH = /^\/(?:_cdn\/assets\/|favicon\.(?:ico|svg|png)$|apple-touch-icon(?:-precomposed)?\.png$|robots\.txt$|sitemap\.xml$|llms(?:-full)?\.txt$|ai\.txt$|humans?\.txt$|browserconfig\.xml$|manifest\.webmanifest$|\.well-known\/)/
const PRIVATE_SECTION = /^\/(?:_api|_cdn|setup|mail|admin|me|members|summary|reservations|finances|settings|explore|split|logs|r)(?:\/|$)/
const ASSET_SECTION = /^\/(?:_api|_cdn|_nuxt)\//

function isPageRequest(path: string): boolean {
  return !ASSET_SECTION.test(path) && !/\.[a-z0-9]{2,8}$/i.test(path)
}

export default defineEventHandler((event) => {
  const path = event.path.split('?')[0] ?? '/'
  const isIndexable = isSiteIndexable()
  const isAiKept = isIndexable && !isAiAllowed()
  if (!isIndexable) setResponseHeaders(event, { 'x-robots-tag': ROBOTS_HEADER, 'tdm-reservation': '1' })
  else if (PRIVATE_SECTION.test(path)) setResponseHeader(event, 'x-robots-tag', isAiKept ? `noindex, nofollow, ${NO_AI_HEADER}` : 'noindex, nofollow')
  else if (isAiKept) setResponseHeaders(event, { 'x-robots-tag': NO_AI_HEADER, 'tdm-reservation': '1' })
  // Personal HTML: never in shared caches; varies with language and session
  if (isPageRequest(path)) {
    setResponseHeader(event, 'cache-control', 'private, no-cache')
    appendResponseHeader(event, 'vary', 'Cookie, Accept-Language')
  }
  if (!getSiteIdentity().blockBots || ALWAYS_PUBLIC_PATH.test(path)) return
  const userAgent = getRequestHeader(event, 'user-agent')
  if (isIndexable && !(isAiKept && isAiCrawler(userAgent))) return
  const botKind = isIndexable ? 'blocked' : classifyBot(userAgent)
  if (!botKind) return
  if (ASSET_SECTION.test(path)) {
    setResponseStatus(event, 403)
    return ''
  }
  setResponseHeaders(event, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' })
  const locale = getLastKnownDefaultLocale()
  return botKind === 'social' ? buildSocialPreviewPage(locale, path) : buildEmptyBotPage(locale)
})
