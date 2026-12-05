import { TUNING } from '#shared/config/tuning'
import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'

/** Icons, backgrounds, the font, e-mail images and animations shipped with the app (server/assets/site). */
export const SITE_ASSET_NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,60}(?:\.[a-z0-9]{1,8})?\.(?:png|jpg|webp|svg|ico|woff2|txt|json|xml)$/
export const MAX_SITE_ASSET_BYTES = TUNING.serverModulesSiteAssetsBundledSiteAssets.MAX_SITE_ASSET_BYTES

const CONTENT_TYPES: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', woff2: 'font/woff2',
  txt: 'text/plain; charset=utf-8', json: 'application/json; charset=utf-8', xml: 'application/xml; charset=utf-8',
}

export function findSiteContentType(name: string): string | null {
  return CONTENT_TYPES[name.split('.').pop() ?? ''] ?? null
}

/** Text formats arrive as text (JSON possibly already parsed); binary ones must arrive as bytes. */
const TEXT_ASSET_PATTERN = /\.(?:svg|txt|json|xml)$/

function convertToBuffer(raw: unknown, name: string): Buffer | null {
  if (Buffer.isBuffer(raw)) return raw
  if (raw instanceof Uint8Array) return Buffer.from(raw)
  if (raw instanceof ArrayBuffer) return Buffer.from(new Uint8Array(raw))
  if (!TEXT_ASSET_PATTERN.test(name)) return null
  if (typeof raw === 'string') return Buffer.from(raw, 'utf8')
  return name.endsWith('.json') && raw !== null && typeof raw === 'object' ? Buffer.from(JSON.stringify(raw), 'utf8') : null
}

/** In the Docker image the files are copied to SITE_ASSETS_DIR (exact binary reads). */
async function readFromDirectory(directory: string): Promise<Map<string, Buffer>> {
  const assets = new Map<string, Buffer>()
  for (const name of await readdir(directory)) {
    if (!SITE_ASSET_NAME_PATTERN.test(name)) continue
    const path = join(directory, name)
    const info = await stat(path)
    if (info.isFile() && info.size <= MAX_SITE_ASSET_BYTES) assets.set(name, await readFile(path))
  }
  return assets
}

/**
 * Without Docker (native installs, development) they come through Nitro's server assets: binaries returned as text
 * are skipped, text formats (the Lottie JSON animations included) are kept.
 */
async function readFromServerAssets(): Promise<Map<string, Buffer>> {
  const assets = new Map<string, Buffer>()
  const storage = useStorage('assets:server')
  for (const key of (await storage.getKeys('site')).filter(entry => entry.startsWith('site:'))) {
    const name = key.slice('site:'.length)
    if (!SITE_ASSET_NAME_PATTERN.test(name)) continue
    const data = convertToBuffer(await storage.getItemRaw(key), name)
    if (data && data.length <= MAX_SITE_ASSET_BYTES) assets.set(name, data)
  }
  return assets
}

export async function readBundledSiteAssets(): Promise<Map<string, Buffer>> {
  const directory = process.env.SITE_ASSETS_DIR
  return directory ? await readFromDirectory(directory) : await readFromServerAssets()
}
