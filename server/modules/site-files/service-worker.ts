import { TUNING } from '#shared/config/tuning'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { listApiBases } from '#shared/network/api-bases'
import { buildFileUrl, listBucketPrefixes } from '#shared/network/file-urls'
import { getDeploymentId } from '#server/core/deployment/deployment-identity'
import { getNetworkSettings } from '../infrastructure/network-settings-service'
import { buildFileAddressContext } from '../storage/file-addresses'
import { fillServiceWorkerTemplate } from './service-worker-template'

/**
 * /sw.js, generated from server/assets/sw-template.txt with the deployment ID (every cache is namespaced with it),
 * the app-shell files of this build and the addresses of the host it is served on. A new deployment changes the file, so browsers replace the worker and
 * drop the old caches.
 */
interface PrecacheEntry {
  url: string
  md5: string
}

const MAX_PRECACHED_BYTES = TUNING.serverModulesSiteFilesServiceWorker.MAX_PRECACHED_BYTES
const cachedWorkers = new Map<string, string>()
const MAX_CACHED_WORKERS = 16

function findPublicDirectory(): string | null {
  const candidates = [
    process.env.PUBLIC_DIR,
    process.argv[1] ? resolve(dirname(process.argv[1]), '../public') : undefined,
    join(process.cwd(), '.output/public'),
    join(process.cwd(), 'public'),
  ].filter((candidate): candidate is string => Boolean(candidate))
  return candidates.find(directory => existsSync(join(directory, '_nuxt'))) ?? null
}

async function listPrecacheEntries(): Promise<PrecacheEntry[]> {
  const publicDirectory = findPublicDirectory()
  if (!publicDirectory) return []
  const bundleDirectory = join(publicDirectory, '_nuxt')
  const entries: PrecacheEntry[] = []
  for (const name of (await readdir(bundleDirectory)).sort()) {
    if (!/\.(?:js|css)$/.test(name)) continue
    const data = await readFile(join(bundleDirectory, name)).catch(() => null)
    if (data && data.length <= MAX_PRECACHED_BYTES) entries.push({ url: `/_nuxt/${name}`, md5: createHash('md5').update(data).digest('hex') })
  }
  return entries
}

/** This host's addresses the worker needs: the API in priority order, the assets bucket, the photo buckets, icons. */
export interface WorkerAddresses {
  api: string[]
  assets: string[]
  photos: string[]
  icon: string
  badge: string
}

export function listWorkerAddresses(pageOrigin: string): WorkerAddresses {
  const context = { ...buildFileAddressContext('absolute'), pageOrigin }
  return {
    api: listApiBases(getNetworkSettings(), { host: new URL(pageOrigin).host, origin: pageOrigin }),
    assets: listBucketPrefixes('assets', context),
    photos: [...listBucketPrefixes('profiles', context), ...listBucketPrefixes('gifts', context)],
    icon: buildFileUrl('assets', 'icon-192.png', context),
    badge: buildFileUrl('assets', 'icon-48.png', context),
  }
}

/** The worker's source for one page host, or null when the template is missing or malformed. */
export async function buildServiceWorker(pageOrigin: string): Promise<string | null> {
  const deploymentId = getDeploymentId() || 'starting'
  const addresses = JSON.stringify(listWorkerAddresses(pageOrigin))
  const key = `${deploymentId}|${addresses}`
  const cached = cachedWorkers.get(key)
  if (cached) return cached
  const template = String(await useStorage('assets:server').getItem<string>('sw-template.txt') ?? '')
  const body = fillServiceWorkerTemplate(template, {
    deployment: JSON.stringify(deploymentId), precache: JSON.stringify(await listPrecacheEntries()), addresses,
  })
  if (!body) return null
  // One per page host; a handful at most, so a small map is enough (cleared when it grows)
  if (cachedWorkers.size >= MAX_CACHED_WORKERS) cachedWorkers.clear()
  cachedWorkers.set(key, body)
  return body
}
