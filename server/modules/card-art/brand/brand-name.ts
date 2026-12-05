import { sanitizeText } from '#shared/text/sanitize-text'

/**
 * The company's name from what its page declares (structured data, site name, app name, manifest), or else from
 * the part of the page title that matches its address ("Falabella.com | Todo…" on falabella.com → "Falabella").
 * Marketing titles that do not name the site are never used.
 */
const TITLE_SEPARATORS = /\s+[|–—\-:·»•]\s+|\s*[|–—·»•]\s*/
const DOMAIN_ENDING = /\.(?:com|cl|net|org|co|es|ar|mx|pe|io|app|shop|store|store\.cl|com\.\w{2})$/i
const MAX_SOURCE_LENGTH = 60

function simplify(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
}

/** The registrable-looking label of the address ("www.tienda.falabella.com" → "falabella"). */
export function readHostLabel(pageUrl: string): string {
  const parts = new URL(pageUrl).hostname.replace(/^www\./, '').split('.')
  const meaningful = parts.length > 2 && parts.at(-2)!.length <= 3 ? parts.at(-3) : parts.at(-2) ?? parts[0]
  return meaningful ?? ''
}

function cleanName(name: string): string | null {
  const cleaned = sanitizeText(name).replace(DOMAIN_ENDING, '').replace(/\s+/g, ' ').trim()
  return cleaned && cleaned.length <= MAX_SOURCE_LENGTH && /\p{L}|\p{N}/u.test(cleaned) ? cleaned : null
}

/** The first words of a segment, up to the one that completes the site's name ("Netflix: Ve series…" → "Netflix"). */
function keepNamingWords(segment: string, label: string): string {
  const words = segment.split(/\s+/)
  for (let count = 1; count <= words.length; count++) {
    const leading = words.slice(0, count).join(' ')
    if (simplify(leading).includes(label)) return leading.replace(/[\s:;,.!?¡¿-]+$/u, '')
  }
  return segment
}

/** The title's segment that names the site, if any segment does (only the words of the name). */
function pickTitleSegment(title: string, hostLabel: string): string | null {
  const label = simplify(hostLabel)
  if (label.length < 2) return null
  const segment = title.split(TITLE_SEPARATORS).map(part => part.trim()).find((part) => {
    const simple = simplify(part)
    return simple.length >= 2 && (simple.includes(label) || label.includes(simple))
  })
  return segment ? cleanName(keepNamingWords(segment, label)) : null
}

function matchesLabel(name: string, hostLabel: string): boolean {
  const simple = simplify(name)
  const label = simplify(hostLabel)
  return label.length >= 2 && simple.length >= 2 && (simple.includes(label) || label.includes(simple))
}

/**
 * declared: names the page or its manifest declare (most reliable first). One that matches the address wins, then
 * the title's segment that names the site (lider.cl belongs to a group named otherwise), then the first declared.
 */
export function chooseBrandName(declared: readonly string[], title: string | null, pageUrl: string): string | null {
  const hostLabel = readHostLabel(pageUrl)
  const cleaned = declared.map(cleanName).filter((name): name is string => name !== null)
  const matching = cleaned.find(name => matchesLabel(name, hostLabel))
  if (matching) return matching
  const fromTitle = title ? pickTitleSegment(title, hostLabel) : null
  return fromTitle ?? cleaned[0] ?? null
}
