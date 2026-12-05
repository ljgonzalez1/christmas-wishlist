import type { LocaleCode } from '#shared/i18n/locale-codes'
import { getLanguage, getLocaleProfile } from '#shared/i18n/locale-profiles'
import { createTranslator } from '#shared/i18n/translate'
import { findCanonicalOrigin, getSiteText } from '#server/core/config/site-links'
import { escapeMarkup } from '#server/core/http/plain-page'
import { buildSocialImageName, SOCIAL_IMAGE_SIZE } from '#shared/constants/app'
import { buildAssetUrl } from '../storage/file-addresses'

export function buildEmptyBotPage(locale: LocaleCode): string {
  const title = createTranslator(locale)('meta.privateTitle')
  return `<!doctype html><html lang="${getLanguage(locale)}"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow,noai,noimageai"><title>${escapeMarkup(title)}</title></head><body></body></html>`
}

/** Only generic Open Graph tags (no private data), so a shared link still looks good (banner in the link's language). */
export function buildSocialPreviewPage(locale: LocaleCode, path: string): string {
  const origin = findCanonicalOrigin()
  const language = getLanguage(locale)
  const site = getSiteText(language)
  const image = buildAssetUrl(buildSocialImageName(language), 'absolute')
  const name = escapeMarkup(site.name)
  const description = escapeMarkup(site.description)
  return `<!doctype html><html lang="${escapeMarkup(getLocaleProfile(locale).bcp47)}"><head><meta charset="utf-8">
<title>${name}</title>
<meta name="robots" content="noindex,nofollow,noai,noimageai">
<meta name="description" content="${description}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${name}">
<meta property="og:title" content="${name}"><meta property="og:description" content="${description}">
<meta property="og:url" content="${escapeMarkup(`${origin}${path}`)}"><meta property="og:locale" content="${escapeMarkup(locale)}">
<meta property="og:image" content="${escapeMarkup(image)}"><meta property="og:image:secure_url" content="${escapeMarkup(image)}"><meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="${SOCIAL_IMAGE_SIZE.width}"><meta property="og:image:height" content="${SOCIAL_IMAGE_SIZE.height}">
<meta property="og:image:alt" content="${escapeMarkup(createTranslator(locale)('meta.ogAlt'))}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${name}">
<meta name="twitter:description" content="${description}"><meta name="twitter:image" content="${escapeMarkup(image)}">
<meta name="twitter:image:alt" content="${escapeMarkup(createTranslator(locale)('meta.ogAlt'))}"><link rel="image_src" href="${escapeMarkup(image)}">
<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
</head><body></body></html>`
}
