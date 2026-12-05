import { isNeutral } from '../card-colors'
import { chooseBrandName } from './brand-name'
import { isCaptchaWall } from './captcha-detection'
import { findLogo, type FoundLogo, type LogoCandidate } from './logo-candidates'
import { readManifest } from './manifest-source'
import { readPageSources, type PageSources } from './page-sources'
import { BlockedFetchError, fetchPublicResource } from './safe-fetch'
import { collectSiteColors } from './site-colors'

/**
 * A visit to the link of a gift card: the company's name, logo and colors, each found by its own module and each
 * allowed to fail alone. "blocked": a captcha wall or a link that may not be visited (nothing is taken; no retry).
 * "unreachable": the site did not answer (worth another try later).
 */
export type BrandOutcome = 'found' | 'nothing' | 'blocked' | 'unreachable'

export interface BrandFindings {
  outcome: BrandOutcome
  name: string | null
  logo: FoundLogo | null
  palette: string[]
  /** The base of the card: the logo's average color, else the site's main color */
  baseColor: string | null
}

const PAGE_LIMITS = { maxBytes: 2_000_000, timeoutMs: 10_000, accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5', isTruncationAllowed: true }
const STYLESHEET_LIMITS = { maxBytes: 800_000, timeoutMs: 5000, accept: 'text/css,*/*;q=0.5' }
const MAX_LOGO_CANDIDATES = 10

function describeEmpty(outcome: BrandOutcome): BrandFindings {
  return { outcome, name: null, logo: null, palette: [], baseColor: null }
}

async function readStylesheets(urls: readonly string[]): Promise<string[]> {
  const sheets = await Promise.all(urls.map(url => fetchPublicResource(url, STYLESHEET_LIMITS)
    .then(fetched => (fetched.status < 400 ? fetched.body.toString('utf8') : ''))
    .catch(() => '')))
  return sheets.filter(Boolean)
}

function listLogoCandidates(sources: PageSources, manifestIcons: readonly string[]): LogoCandidate[] {
  const seen = new Set<string>()
  const keepNewUrl = (url: string): LogoCandidate | null => {
    if (seen.has(url)) return null
    seen.add(url)
    return { url }
  }
  const candidates: (LogoCandidate | null)[] = [
    ...sources.inlineSvgLogos.map(svg => ({ svg })),
    ...sources.logos.map(keepNewUrl),
    sources.maskIcon ? { url: sources.maskIcon.url, fill: sources.maskIcon.color } : null,
    ...manifestIcons.map(keepNewUrl),
    ...sources.icons.map(keepNewUrl),
    ...sources.otherLogos.map(keepNewUrl),
  ]
  return candidates.filter((candidate): candidate is LogoCandidate => candidate !== null).slice(0, MAX_LOGO_CANDIDATES)
}

async function readPage(link: string, timeoutMs: number): Promise<{ html: string, url: string } | BrandOutcome> {
  try {
    const page = await fetchPublicResource(link, { ...PAGE_LIMITS, timeoutMs })
    if (isCaptchaWall(page)) return 'blocked'
    if (page.status >= 400 || !/html|xml/.test(page.contentType || 'text/html')) return page.status >= 500 ? 'unreachable' : 'nothing'
    return { html: page.body.toString('utf8'), url: page.url }
  }
  catch (error) {
    return error instanceof BlockedFetchError || error instanceof TypeError ? 'blocked' : 'unreachable'
  }
}

/**
 * The logo's main color; a white, black or grey logo (made for a colored header) has no color of its own, and a logo
 * of many colors has none that stands for it, so the site's main color wins then, when it has one.
 */
function chooseBaseColor(logo: FoundLogo | null, palette: readonly string[]): string | null {
  const isOwnColor = logo && !isNeutral(logo.averageColor) && !logo.isMulticolor
  if (logo && (isOwnColor || !palette.length)) return logo.averageColor
  return palette[0] ?? logo?.averageColor ?? null
}

/** pageTimeoutMs: how long the page may take (the catalog builder waits longer for slow shops). */
export async function extractBrand(link: string, pageTimeoutMs = PAGE_LIMITS.timeoutMs): Promise<BrandFindings> {
  const page = await readPage(link, pageTimeoutMs)
  if (typeof page === 'string') return describeEmpty(page)
  const sources = readPageSources(page.html, page.url)
  const manifest = await readManifest(sources.manifestUrl)
  const stylesheets = await readStylesheets(sources.stylesheets)
  const palette = collectSiteColors([...sources.declaredColors, ...manifest.colors], [sources.inlineCss, ...stylesheets])
  const logo = await findLogo(listLogoCandidates(sources, manifest.icons))
  const name = chooseBrandName([...sources.names, ...manifest.names], sources.title, page.url)
  const baseColor = chooseBaseColor(logo, palette)
  const outcome = name || logo || baseColor ? 'found' : 'nothing'
  return { outcome, name, logo, palette, baseColor }
}
