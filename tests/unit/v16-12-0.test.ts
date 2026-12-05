import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { signS3Address } from '../../server/core/storage/s3-signing'
import { buildVariantKey, isPhotoKey, isValidFileKey, readPhotoKeyImageId } from '../../server/modules/storage/file-keys'
import { ALL_VARIANT_SIDES } from '../../shared/media/photo-tiers'

/** 16.12.0: photo copies can be saved again; photos and backups go straight from the storage to the browser. */
const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const OWNER = '0b5e3c1a-1111-4222-8333-444455556666'
const IMAGE = 'AbCdEfGhIjKlMnOpQrSt'

describe('16.12.0 every copy of a photo can be saved (the cause of the slow photos)', () => {
  it('accepts the 16, 64 and 128 px copies, which were refused since 16.10.2', () => {
    for (const side of ALL_VARIANT_SIDES) {
      const key = `${OWNER}/${IMAGE}.${side}.webp`
      expect(isValidFileKey('gifts', key)).toBe(true)
      expect(isValidFileKey('profiles', key)).toBe(true)
      expect(isPhotoKey(key)).toBe(true)
      expect(readPhotoKeyImageId(key)).toBe(IMAGE)
      expect(buildVariantKey('gifts', OWNER, IMAGE, side)).toBe(key)
    }
    expect(isValidFileKey('gifts', `${OWNER}/${IMAGE}.32.webp`)).toBe(false)
    expect(isValidFileKey('app', `${OWNER}/${IMAGE}.64.webp`)).toBe(false)
  })

  it('tries again the photos the background job gave up on (data-safe migration)', () => {
    const migration = read('server/assets/migrations/016_14_photo_copies_retry.sql')
    expect(migration).toContain('UPDATE images SET variants_attempts = 0 WHERE variants_done_at IS NULL;')
    expect(migration).not.toMatch(/\b(?:DROP|DELETE|ALTER|TRUNCATE)\b/)
    expect(read('server/assets/schema/current.sql')).toContain('016_13_photo_previews 016_14_photo_copies_retry')
  })
})

describe('16.12.0 a photo\'s address is its place in the storage, public', () => {
  it('writes the owner\'s account id, without token, and keeps the preview', () => {
    const url = read('server/modules/images/image-url.ts')
    expect(url).toContain('const folder = findOwnerId(ownerPublicId) ?? ownerPublicId')
    expect(url).toContain('buildStoredFileUrl(role, `${folder}/${imageId}.webp`, \'page\')')
    expect(url).not.toContain('createImageToken')
    expect(read('server/modules/bootstrap/startup.ts')).toContain('await loadOwnerIds()')
    expect(read('server/modules/backups/restore-aftercare.ts')).toContain('await loadOwnerIds()')
  })

  it('the app still answers what the storage does not have, for anyone, old addresses included', () => {
    const response = read('server/modules/images/photo-response.ts')
    expect(response).toContain('const isOwnerValid = isUuid(owner) || isPublicId(owner)')
    expect(response).not.toContain('findAuthentication')
    expect(response).toContain('\'public, max-age=31536000, immutable\'')
    expect(read('server/modules/images/image-repository.ts')).toContain('(owner.public_id = ${ownerRef} OR owner.id::text = ${ownerRef})')
  })
})

describe('16.12.0 backups are read by the proxy with a one-minute signature', () => {
  it('signs addresses exactly as S3 does (AWS\'s published example)', () => {
    const address = signS3Address({
      url: new URL('https://examplebucket.s3.amazonaws.com/test.txt'), accessKey: 'AKIAIOSFODNN7EXAMPLE',
      secretKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', region: 'us-east-1', now: new Date('2013-05-24T00:00:00Z'), expiresSeconds: 86400,
    })
    expect(address).toBe('https://examplebucket.s3.amazonaws.com/test.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20130524T000000Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404')
  })

  it('still checks the admin, hands the download over only behind the proxy, and streams it otherwise', () => {
    const download = read('server/api/v1/admin/backups/[id]/download.get.ts')
    expect(download.indexOf('await requireAdmin(event)')).toBeLessThan(download.indexOf('buildBackupHandoff(event, name)'))
    expect(download).toContain('setResponseHeader(event, \'x-accel-redirect\', handoff)')
    expect(download).toContain('return sendStream(event, Readable.from(streamBackupArchive(name, bytes)))')
    const handoff = read('server/modules/backups/backup-handoff.ts')
    expect(handoff).toContain('getRequestHeader(event, HANDOFF_HEADER) === \'off\'')
    expect(handoff).toContain('const SIGNATURE_SECONDS = 60')
  })
})

describe('16.12.0 the app behind its own front proxy', () => {
  it('believes the proxy\'s peer only from the loopback and only when the container says it is there', () => {
    const proxy = read('server/core/http/front-proxy.ts')
    expect(proxy).toContain('if (!socketAddress || !isFrontProxyActive() || !isLoopbackAddress(socketAddress)) return socketAddress')
    expect(read('server/core/http/forwarding.ts')).toContain('const address = readPeerAddress(event)')
    expect(read('server/plugins/00.public-paths.ts')).toContain('return isLoopbackAddress(readPeerAddress(event) ?? \'\')')
  })

  it('opens only the public buckets of the bundled storage on its website port', () => {
    const buckets = read('server/modules/storage/public-buckets.ts')
    expect(buckets).toContain('const PUBLIC_ROLES: readonly BucketRole[] = [\'assets\', \'profiles\', \'gifts\']')
    expect(buckets).toContain('if (!isFrontProxyStorage(connection)) return')
    const storage = read('docker/storage/entrypoint.sh')
    expect(storage).toContain('[s3_web]')
    expect(storage).toContain('bind_addr = "$listen:3902"')
    expect(storage).toContain('root_domain = ".web.garage.localhost"')
    expect(read('docker-compose.yml')).not.toContain('3902')
  })
})
