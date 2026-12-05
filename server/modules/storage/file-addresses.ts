import type { H3Event } from 'h3'
import type { BucketRole } from '#shared/contracts/infrastructure'
import { buildFileUrl, type FileAddressContext } from '#shared/network/file-urls'
import { findCanonicalOrigin } from '#server/core/config/site-links'
import { readPageOrigin } from '#server/core/http/page-origin'
import { getNetworkSettings } from '../infrastructure/network-settings-service'
import { getStorageBuckets } from './storage-config'

/**
 * Public addresses of stored files (<file entry>/<bucket>/<key>, see shared/network/file-urls), for the page of the
 * request being answered ("page": relative when the file is on that page's host) or written out in full
 * ("absolute": e-mails, link previews, sitemaps).
 */
function tryUseEvent(): H3Event | null {
  try {
    return useEvent()
  }
  catch {
    return null
  }
}

export function buildFileAddressContext(mode: 'page' | 'absolute'): FileAddressContext {
  const event = mode === 'page' ? tryUseEvent() : null
  return {
    cdnEntries: getNetworkSettings().cdnEntries,
    buckets: getStorageBuckets(),
    pageOrigin: event ? readPageOrigin(event) : null,
    siteOrigin: findCanonicalOrigin(),
  }
}

export function buildStoredFileUrl(role: BucketRole, key: string, mode: 'page' | 'absolute'): string {
  return buildFileUrl(role, key, buildFileAddressContext(mode))
}

/** A system file of the assets bucket ("icon-192.png"). */
export function buildAssetUrl(name: string, mode: 'page' | 'absolute' = 'page'): string {
  return buildStoredFileUrl('assets', name, mode)
}
