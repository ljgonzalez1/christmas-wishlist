import type { H3Event } from 'h3'
import { HANDOFF_HEADER, isFrontProxyStorage, STORAGE_HANDOFF_PREFIX } from '#server/core/http/front-proxy'
import { signS3Address } from '#server/core/storage/s3-signing'
import { getStorageConnection } from '../storage/storage-config'
import { resolveBackupsBucket } from './backup-config'

/**
 * 16.12.0: a backup's download, handed to the container's front proxy. The app still checks that the admin asks for
 * it (the archive holds the whole site, its keys included); then it answers with no body and an internal address
 * (X-Accel-Redirect) whose query carries a signature valid for one minute, and the proxy streams the archive from the
 * storage to the browser itself: one read, at the network's speed, never through the app. The address only exists
 * inside the container (the browser and every log only ever see /api/…/download). When the proxy cannot get it from
 * the storage, it asks the app again (X-Ln-Handoff: off) and the app streams it, as until 16.11.2.
 */
const SIGNATURE_SECONDS = 60
/** Only plain names (the proxy passes the path as it is): the backups' bucket and archives always are */
const PLAIN_SEGMENT = /^[A-Za-z0-9._-]{1,255}$/

export function buildBackupHandoff(event: H3Event, name: string): string | null {
  const connection = getStorageConnection()
  const bucket = resolveBackupsBucket()
  if (!isFrontProxyStorage(connection) || getRequestHeader(event, HANDOFF_HEADER) === 'off') return null
  if (!PLAIN_SEGMENT.test(bucket) || !PLAIN_SEGMENT.test(name)) return null
  const address = signS3Address({
    url: new URL(`${new URL(connection.endpoint).origin}/${bucket}/${name}`),
    accessKey: connection.accessKey, secretKey: connection.secretKey, region: connection.region || 'us-east-1',
    now: new Date(), expiresSeconds: SIGNATURE_SECONDS,
  })
  const signed = new URL(address)
  return `${STORAGE_HANDOFF_PREFIX}${signed.pathname}${signed.search}`
}
