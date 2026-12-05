import { LOCALE_CODES } from '#shared/i18n/locale-codes'
import { getLocaleProfile } from '#shared/i18n/locale-profiles'
import { buildAssetUrl } from '../storage/file-addresses'
import { getSiteOrigin, PUBLIC_PAGES, type PublicPage } from './public-pages'

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
}

function renderUrl(page: PublicPage, origin: string, today: string): string {
  const location = `${origin}${page.path}`
  const languageTags = [...new Set(LOCALE_CODES.map(locale => getLocaleProfile(locale).bcp47))]
  const alternates = languageTags.map(tag => `    <xhtml:link rel="alternate" hreflang="${escapeXml(tag)}" href="${escapeXml(`${location}?lang=${tag}`)}"/>`).join('\n')
  const image = page.path === '/' ? `\n    <image:image><image:loc>${escapeXml(buildAssetUrl('og-es.jpg', 'absolute'))}</image:loc></image:image>` : ''
  return `  <url>
    <loc>${escapeXml(location)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${page.changeFrequency}</changefreq>
    <priority>${page.priority}</priority>
${alternates}
    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(location)}"/>${image}
  </url>`
}

/** Public pages with their language alternates (?lang=…) and the image that represents the site. */
export function buildSitemap(): string {
  const origin = getSiteOrigin()
  const today = new Date().toISOString().slice(0, 10)
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${PUBLIC_PAGES.map(page => renderUrl(page, origin, today)).join('\n')}
</urlset>
`
}
