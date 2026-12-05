import { fetchPublicResource } from './safe-fetch'

/** The site's web app manifest: its names, colors and icons (the icons as absolute links, largest first). */
export interface ManifestFindings {
  names: string[]
  colors: string[]
  icons: string[]
}

const MANIFEST_LIMITS = { maxBytes: 200_000, timeoutMs: 5000, accept: 'application/manifest+json,application/json;q=0.9,*/*;q=0.5' }
const EMPTY: ManifestFindings = { names: [], colors: [], icons: [] }

interface ManifestIcon {
  src?: unknown
  sizes?: unknown
  purpose?: unknown
}

function readIconSize(icon: ManifestIcon): number {
  return typeof icon.sizes === 'string' ? Math.max(0, ...icon.sizes.split(/\s+/).map(size => Number.parseInt(size, 10) || 0)) : 0
}

export async function readManifest(manifestUrl: string | null): Promise<ManifestFindings> {
  if (!manifestUrl) return EMPTY
  try {
    const fetched = await fetchPublicResource(manifestUrl, MANIFEST_LIMITS)
    if (fetched.status >= 400) return EMPTY
    const manifest = JSON.parse(fetched.body.toString('utf8')) as Record<string, unknown>
    const readText = (value: unknown): string[] => (typeof value === 'string' && value.trim() ? [value.trim()] : [])
    const icons = (Array.isArray(manifest.icons) ? manifest.icons as ManifestIcon[] : [])
      // A "maskable" icon has its own solid background; "monochrome" is a silhouette: neither is the logo itself
      .filter(icon => typeof icon.src === 'string' && !/maskable|monochrome/.test(String(icon.purpose ?? '')))
      .sort((left, right) => readIconSize(right) - readIconSize(left))
      .map(icon => new URL(String(icon.src), fetched.url).toString())
    return { names: [...readText(manifest.short_name), ...readText(manifest.name)], colors: [...readText(manifest.theme_color), ...readText(manifest.background_color)], icons }
  }
  catch {
    return EMPTY
  }
}
