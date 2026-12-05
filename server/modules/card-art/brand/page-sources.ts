import { load, type CheerioAPI } from 'cheerio'

/**
 * What a company's page says about itself, read from its HTML (no script runs): its names, its logos and icons,
 * its manifest, its stylesheets and the colors it declares. Each list goes from the most to the least reliable.
 */
export interface PageSources {
  /** Names the page declares (structured data, site and app names); the title is kept apart */
  names: string[]
  title: string | null
  /** Logos that name the company or sit in the page header (JSON-LD first): tried before the icons */
  logos: string[]
  /** Other pictures that only say "logo" (tried after the icons: often partners, banks or campaigns) */
  otherLogos: string[]
  icons: string[]
  maskIcon: { url: string, color: string | null } | null
  manifestUrl: string | null
  stylesheets: string[]
  declaredColors: string[]
  inlineCss: string
  inlineSvgLogos: string[]
}

const NAME_META = ['og:site_name', 'application-name', 'apple-mobile-web-app-title'] as const
const ORGANIZATION_TYPES = /^(?:Organization|Corporation|Brand|Store|OnlineStore|LocalBusiness|Airline|Restaurant|WebSite)$/
/** "logo" anywhere ("site-logo", "logotipo"); "brand" and "marca" only as words ("rebranding" is a campaign) */
const LOGO_HINT = /logo|(?:^|[\s_\-/.])(?:brand|marca)(?:[\s_\-/.@]|$)/i
/** Other companies' logos and campaign pictures a page also shows */
const FOREIGN_HINT = /partner|sponsor|payment|pago|banco|bank|promo|banner|campa[nñ]|app-?store|google-?play|cup[oó]n|coupon|social|facebook|instagram|twitter|youtube|tiktok|whatsapp|footer|black[\s_-]?friday|cyber|hot[\s_-]?sale|evento|event|navidad|christmas|temporada|season/i
const MAX_STYLESHEETS = 3

function resolveUrl(value: string | undefined, base: string): string | null {
  if (!value || value.startsWith('data:')) return null
  try {
    const url = new URL(value.trim(), base)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null
  }
  catch {
    return null
  }
}

/** The largest image of a srcset ("a.png 1x, b.png 2x"). */
function pickFromSrcset(srcset: string | undefined): string | undefined {
  return srcset?.split(',').map(part => part.trim().split(/\s+/)[0]).filter(Boolean).pop()
}

function collectJsonLd(page: CheerioAPI, base: string): { names: string[], logos: string[] } {
  const names: string[] = []
  const logos: string[] = []
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit)
    if (!node || typeof node !== 'object') return
    const entry = node as Record<string, unknown>
    const types = ([] as unknown[]).concat(entry['@type'] ?? [])
    if (types.some(type => typeof type === 'string' && ORGANIZATION_TYPES.test(type))) {
      if (typeof entry.name === 'string') names.push(entry.name)
      const logo = typeof entry.logo === 'string' ? entry.logo : (entry.logo as { url?: unknown } | undefined)?.url
      const resolved = typeof logo === 'string' ? resolveUrl(logo, base) : null
      if (resolved) logos.push(resolved)
    }
    for (const key of ['@graph', 'publisher', 'brand', 'parentOrganization']) visit(entry[key])
  }
  page('script[type="application/ld+json"]').each((_index, element) => {
    try {
      visit(JSON.parse(page(element).text()))
    }
    catch {
      // A broken block says nothing
    }
  })
  return { names, logos }
}

function readParentClass(node: ReturnType<CheerioAPI>): string | undefined {
  const parent = node.parents('a, div, header, span').first()
  return parent.attr('class')
}

function simplifyWord(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
}

function isHomeLink(href: string | undefined, base: string): boolean {
  if (!href) return false
  try {
    const target = new URL(href, base)
    return target.origin === new URL(base).origin && (target.pathname === '/' || target.pathname === '')
  }
  catch {
    return false
  }
}

/**
 * 0: names the site's address; 1: names the company; 2: in the page header or the link home; 3: only says "logo";
 * null: not a logo of its own (a partner's, a campaign's).
 */
function rankLogoImage(node: ReturnType<CheerioAPI>, base: string, brandWords: readonly (string | null)[]): number | null {
  const own = [node.attr('class'), node.attr('id'), node.attr('alt'), node.attr('src'), node.attr('href')].join(' ')
  const around = `${own} ${readParentClass(node) ?? ''}`
  if (!LOGO_HINT.test(around) || FOREIGN_HINT.test(around)) return null
  const simple = simplifyWord(own)
  const named = brandWords.findIndex(word => word !== null && simple.includes(word))
  if (named >= 0) return named === 0 ? 0 : 1
  return node.closest('header, nav').length || isHomeLink(node.closest('a').attr('href'), base) ? 2 : 3
}

function collectLogoImages(page: CheerioAPI, base: string, brandWords: readonly (string | null)[]): { url: string, rank: number }[] {
  const found: { url: string, rank: number }[] = []
  page('img, image').each((_index, element) => {
    const node = page(element)
    const rank = rankLogoImage(node, base, brandWords)
    const source = node.attr('src') ?? node.attr('href') ?? node.attr('data-src') ?? pickFromSrcset(node.attr('srcset'))
    const resolved = resolveUrl(source, base)
    if (rank !== null && resolved) found.push({ url: resolved, rank })
  })
  return found.sort((left, right) => left.rank - right.rank)
}

function collectInlineSvgLogos(page: CheerioAPI): string[] {
  return page('svg').toArray()
    .filter(element => LOGO_HINT.test([page(element).attr('class'), page(element).attr('id'), page(element).attr('aria-label'), page(element).parent().attr('class')].join(' ')))
    .map(element => page.html(element))
    .filter(svg => svg.length < 200_000)
}

function collectIcons(page: CheerioAPI, base: string): string[] {
  const icons = page('link[rel~="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"], link[rel="apple-touch-icon-precomposed"]').toArray()
    .map(element => ({ url: resolveUrl(page(element).attr('href'), base), size: Number.parseInt((page(element).attr('sizes') ?? '0').split('x')[0] ?? '0', 10) || 0, isSvg: /svg/.test(page(element).attr('type') ?? page(element).attr('href') ?? '') }))
    .filter((icon): icon is { url: string, size: number, isSvg: boolean } => icon.url !== null)
    .sort((left, right) => Number(right.isSvg) - Number(left.isSvg) || right.size - left.size)
  return [...icons.map(icon => icon.url), new URL('/favicon.ico', base).toString()]
}

export function readPageSources(html: string, pageUrl: string): PageSources {
  const page = load(html)
  const base = resolveUrl(page('base').attr('href'), pageUrl) ?? pageUrl
  const jsonLd = collectJsonLd(page, base)
  const metaNames = NAME_META.map(name => page(`meta[property="${name}"], meta[name="${name}"]`).attr('content')).filter((name): name is string => !!name)
  const maskIcon = page('link[rel="mask-icon"]').first()
  const maskUrl = resolveUrl(maskIcon.attr('href'), base)
  const names = [...jsonLd.names, ...metaNames].map(name => name.trim()).filter(Boolean)
  const hostLabel = new URL(pageUrl).hostname.replace(/^www\./, '').split('.').at(-2) ?? ''
  // The address first (lider.cl belongs to a group named otherwise): its logo is the one to show
  const brandWords = [hostLabel, ...names].map(simplifyWord).map(word => (word.length >= 3 ? word : null))
  const images = collectLogoImages(page, base, brandWords)
  return {
    names,
    title: page('title').first().text().trim() || null,
    logos: [...images.filter(image => image.rank === 0).map(image => image.url), ...jsonLd.logos, resolveUrl(page('meta[property="og:logo"]').attr('content'), base),
      ...images.filter(image => image.rank === 1 || image.rank === 2).map(image => image.url)].filter((url): url is string => !!url),
    otherLogos: images.filter(image => image.rank === 3).map(image => image.url),
    icons: collectIcons(page, base),
    maskIcon: maskUrl ? { url: maskUrl, color: maskIcon.attr('color') ?? null } : null,
    manifestUrl: resolveUrl(page('link[rel="manifest"]').attr('href'), base),
    stylesheets: page('link[rel="stylesheet"]').toArray().map(element => resolveUrl(page(element).attr('href'), base)).filter((url): url is string => !!url).slice(0, MAX_STYLESHEETS),
    declaredColors: page('meta[name="theme-color"], meta[name="msapplication-TileColor"]').toArray().map(element => page(element).attr('content') ?? '').filter(Boolean),
    inlineCss: page('style').toArray().map(element => page(element).text()).join('\n').slice(0, 300_000),
    inlineSvgLogos: collectInlineSvgLogos(page),
  }
}
