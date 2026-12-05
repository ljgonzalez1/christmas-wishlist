// Maintainers only (needs Internet): reads each company of scripts/brand-catalog/companies.json from its own site
// (the logo's address and the colors), settles a card theme that reads well and writes server/card-art/brands.json,
// which holds no pictures (the server reads each logo itself, once per company). Optional contact sheets to review.
//   yarn brands:catalog [--only=slug,slug] [--sheet=/tmp/brands]
// A company's entry in companies.json may fix what the site does not say well: baseColor, palette, logoUrl
// (null: read from the gift's link), nameStyle ({ font, isUppercase, isHidden }).
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import { extractBrand, type BrandFindings } from '../server/modules/card-art/brand/brand-extractor'
import { findLogo, type FoundLogo } from '../server/modules/card-art/brand/logo-candidates'
import type { CatalogBrand } from '../server/modules/card-art/brand-catalog'
import { composeBrandCard, resolveCardTheme, DEFAULT_NAME_STYLE, type NameStyle } from '../server/modules/card-art/card-composer'
import { renderPicture } from '../server/modules/card-art/card-rasterizer'

interface Company {
  slug: string
  name: string
  domains: string[]
  url: string
  baseColor?: string | null
  palette?: string[]
  logoUrl?: string | null
  hasLogo?: boolean
  nameStyle?: Partial<NameStyle>
}

const COMPANIES_FILE = 'scripts/brand-catalog/companies.json'
const CATALOG_FILE = 'server/card-art/brands.json'
const LIST_FILE = 'docs/BRANDS.md'
const PARALLEL_VISITS = 4
/** Slow shops get longer than the server's 10 s */
const PAGE_TIMEOUT_MS = 30_000
const SHEET_COLUMNS = 4
const SHEET_ROWS = 4
const THUMB_SIDE = 480
/** A logo this much wider than tall already spells the name (a wordmark): the name is not written again */
const WORDMARK_RATIO = 2.4
/** A site that turns visitors like this one away often still serves its icons: one this large is worth showing */
const ICON_PATHS = ['/favicon.svg', '/apple-touch-icon.png', '/apple-touch-icon-precomposed.png', '/favicon.ico']
const MIN_ICON_SIDE = 48

const flags = process.argv.slice(2)
const only = flags.find(flag => flag.startsWith('--only='))?.slice(7).split(',')
const sheetDirectory = flags.find(flag => flag.startsWith('--sheet='))?.slice(8)

async function readJson<TValue>(path: string, fallback: TValue): Promise<TValue> {
  return await readFile(path, 'utf8').then(text => JSON.parse(text) as TValue).catch(() => fallback)
}

async function isWordmark(findings: BrandFindings): Promise<boolean> {
  if (!findings.logo) return false
  const { width = 1, height = 1 } = await sharp(findings.logo.png).trim().metadata().catch(() => ({ width: 1, height: 1 }))
  return width / height >= WORDMARK_RATIO
}

/** The site's well-known icon addresses, for sites whose pages cannot be read. */
async function probeIcons(link: string): Promise<FoundLogo | null> {
  const { origin } = new URL(link)
  for (const path of ICON_PATHS) {
    const found = await findLogo([{ url: `${origin}${path}` }]).catch(() => null)
    const { width = 0, height = 0 } = found ? await sharp(found.png).metadata() : {}
    if (found && Math.max(width, height) >= MIN_ICON_SIDE) return found
  }
  return null
}

async function buildEntry(company: Company): Promise<{ brand: CatalogBrand, findings: BrandFindings }> {
  const read = await extractBrand(company.url, PAGE_TIMEOUT_MS)
  const hasLogo = company.hasLogo ?? true
  const fixedLogo = company.logoUrl ? await findLogo([{ url: company.logoUrl }]).catch(() => null) : null
  const found = fixedLogo ?? read.logo ?? await probeIcons(company.url)
  const findings = { ...read, logo: hasLogo ? found : null }
  const baseColor = company.baseColor !== undefined ? company.baseColor : findings.baseColor
  const palette = company.palette ?? findings.palette
  const nameStyle = { ...DEFAULT_NAME_STYLE, isHidden: await isWordmark(findings), ...company.nameStyle }
  const brand: CatalogBrand = {
    slug: company.slug,
    name: company.name,
    domains: company.domains,
    nameStyle,
    logoUrl: hasLogo ? company.logoUrl ?? findings.logo?.source ?? null : null,
    hasLogo,
    theme: await resolveCardTheme({ baseColor, palette }),
  }
  return { brand, findings }
}

/** Runs the visits a few at a time (each site once). */
async function visitAll(companies: readonly Company[]): Promise<Map<string, { brand: CatalogBrand, findings: BrandFindings }>> {
  const results = new Map<string, { brand: CatalogBrand, findings: BrandFindings }>()
  const queue = [...companies]
  const workers = Array.from({ length: PARALLEL_VISITS }, async () => {
    for (let company = queue.shift(); company; company = queue.shift()) {
      const result = await buildEntry(company)
      results.set(company.slug, result)
      const { findings, brand } = result
      console.log(`${findings.outcome.padEnd(11)} ${company.slug.padEnd(24)} logo=${findings.logo ? (brand.logoUrl ? 'url' : 'inline') : '-'} base=${brand.theme.baseColor ?? '-'} hidden=${brand.nameStyle.isHidden}`)
    }
  })
  await Promise.all(workers)
  return results
}

async function writeSheets(results: Map<string, { brand: CatalogBrand, findings: BrandFindings }>): Promise<void> {
  if (!sheetDirectory) return
  await mkdir(sheetDirectory, { recursive: true })
  const thumbs: Buffer[] = []
  for (const { brand, findings } of results.values()) {
    const svg = await composeBrandCard({ name: brand.name, logo: findings.logo?.png ?? null, baseColor: brand.theme.baseColor, palette: brand.theme.palette, nameStyle: brand.nameStyle }, brand.theme)
    const picture = await renderPicture(svg, THUMB_SIDE)
    thumbs.push(await sharp(picture).resize(THUMB_SIDE, Math.round(THUMB_SIDE * 0.72), { fit: 'contain', background: '#f0ece4' }).flatten({ background: '#f0ece4' }).png().toBuffer())
    await writeFile(join(sheetDirectory, `${brand.slug}.png`), thumbs.at(-1)!)
  }
  const perSheet = SHEET_COLUMNS * SHEET_ROWS
  for (let start = 0; start < thumbs.length; start += perSheet) {
    const page = thumbs.slice(start, start + perSheet)
    const height = Math.round(THUMB_SIDE * 0.72)
    await sharp({ create: { width: THUMB_SIDE * SHEET_COLUMNS, height: height * SHEET_ROWS, channels: 3, background: '#f0ece4' } })
      .composite(page.map((input, index) => ({ input, left: (index % SHEET_COLUMNS) * THUMB_SIDE, top: Math.floor(index / SHEET_COLUMNS) * height })))
      .png().toFile(join(sheetDirectory, `sheet-${String(start / perSheet + 1).padStart(2, '0')}.png`))
  }
}

const { companies } = await readJson<{ companies: Company[] }>(COMPANIES_FILE, { companies: [] })
const previous = await readJson<{ version: number, brands: CatalogBrand[] }>(CATALOG_FILE, { version: 1, brands: [] })
const chosen = companies.filter(company => !only || only.includes(company.slug))
const results = await visitAll(chosen)
const kept = previous.brands.filter(brand => !results.has(brand.slug) && companies.some(company => company.slug === brand.slug))
const brands = [...kept, ...[...results.values()].map(result => result.brand)].sort((left, right) => left.slug.localeCompare(right.slug))
await writeFile(CATALOG_FILE, `${JSON.stringify({ version: 1, brands }, null, 1)}\n`)
const listRows = brands.map(brand => `| ${brand.name} | ${brand.domains.map(domain => `\`${domain}\``).join(', ')} | ${brand.theme.baseColor ?? '—'} | ${brand.hasLogo ? 'yes' : 'no'} |`)
await writeFile(LIST_FILE, `# Companies in the gift card catalog\n\nGenerated by \`yarn brands:catalog\` from \`scripts/brand-catalog/companies.json\` (${brands.length} companies). A gift card\nwhose link belongs to one of these domains (or a subdomain of one) is drawn from the catalog: name, style and\ncolors as below, the logo read once from the company's own site (*Logo: no* = name only).\n\n| Company | Domains | Base color | Logo |\n|---|---|---|---|\n${listRows.join('\n')}\n`)
await writeSheets(results)
console.log(`${brands.length} companies in ${CATALOG_FILE}`)
