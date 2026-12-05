import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { HTTP } from '../../shared/config/http'
import { buildPhotoTierUrl, listPhotoTierUrls, PHOTO_PREVIEW_MARK, splitPhotoAddress } from '../../shared/media/photo-tiers'

/** 16.11.2: photos show at once (a tiny preview inside their address), never painted half-downloaded, never starved. */
const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const PHOTO = 'https://regalos.example/g/a00000000001/AbCdEfGhIjKlMnOpQrSt.webp?t=xyz.123'
const PREVIEW = 'UklGRmgAAABXRUJQVlA4IFwAAAD-_w'

describe('16.11.2 a photo\'s address carries its tiny preview', () => {
  it('splits the address and the preview (a data: URL, never downloaded)', () => {
    const { address, preview } = splitPhotoAddress(`${PHOTO}${PHOTO_PREVIEW_MARK}${PREVIEW}`)
    expect(address).toBe(PHOTO)
    expect(preview).toBe('data:image/webp;base64,UklGRmgAAABXRUJQVlA4IFwAAAD+/w==')
    expect(splitPhotoAddress(PHOTO)).toEqual({ address: PHOTO, preview: null })
    expect(splitPhotoAddress(`${PHOTO}${PHOTO_PREVIEW_MARK}<bad>`)).toEqual({ address: PHOTO, preview: null })
  })

  it('downloads every size without the preview', () => {
    const withPreview = `${PHOTO}${PHOTO_PREVIEW_MARK}${PREVIEW}`
    expect(buildPhotoTierUrl(withPreview, 64)).toBe('https://regalos.example/g/a00000000001/AbCdEfGhIjKlMnOpQrSt.64.webp?t=xyz.123')
    expect(buildPhotoTierUrl(withPreview, 'full')).toBe(PHOTO)
    expect(listPhotoTierUrls(withPreview, 64, 256).every(url => !url.includes('#'))).toBe(true)
  })

  it('is made with the copies, kept in the database and in memory, and put in the pages\' addresses only', () => {
    const migration = read('server/assets/migrations/016_13_photo_previews.sql')
    expect(migration).toContain('ALTER TABLE images ADD COLUMN preview text')
    expect(read('server/assets/schema/current.sql')).toContain('char_length(preview) BETWEEN 8 AND 2000 AND preview ~ \'^[A-Za-z0-9_-]+$\'')
    const variants = read('server/modules/images/image-variants.ts')
    expect(variants).toContain('if (side === PREVIEW_SOURCE_SIDE) previewSource = copy')
    expect(variants).toContain('isLight ? makePreviewOnly(image) : makeEverything(image)')
    const url = read('server/modules/images/image-url.ts')
    expect(url).toContain('role === \'gifts\' && !isImageMissing(imageId) ? findPhotoPreview(imageId) : null')
    // 16.13.1: the offline list uses the plain address (no preview flag any more)
    expect(read('server/modules/images/offline-photos.ts')).toContain('buildImageFileUrl(selectImageBucket(image.kind), image.ownerPublicId, image.id)')
    expect(read('server/modules/bootstrap/startup.ts')).toContain('await loadPhotoPreviews()')
    expect(read('server/modules/backups/restore-aftercare.ts')).toContain('await loadPhotoPreviews()')
  })
})

describe('16.11.2 nothing is seen half-downloaded', () => {
  it('draws the preview at once and each size only when complete', () => {
    const layers = read('app/components/ui/PhotoLayers.vue')
    expect(layers).toContain('v-if="preview"')
    expect(layers).toContain('return layer.state !== \'loading\'')
    expect(read('app/components/ui/GiftPhoto.vue')).toContain(':preview="preview"')
    expect(read('app/components/ui/ImageLightbox.vue')).toContain(':preview="preview"')
  })

  it('asks for a failed size once more before skipping it', () => {
    const composable = read('app/composables/photo-layers.ts')
    expect(composable).toContain('retryLayer(layer, address)')
    expect(composable).toContain('const RETRY_MARK = \'#again\'')
  })

  it('after the page comes alive, looks at the size the server drew (not the preview) and knows if it failed', () => {
    const composable = read('app/composables/photo-layers.ts')
    expect(composable).toContain('querySelector<HTMLImageElement>(\'img:not([data-preview])\')')
    expect(composable).toContain('else receiveError(first)')
    expect(read('app/components/ui/PhotoLayers.vue')).toContain('data-preview')
  })
})

describe('16.11.2 photos are never starved', () => {
  it('does not count the app\'s own calls, and allows a family\'s photos', () => {
    expect(read('server/middleware/03.api-guard.ts')).toContain('if (!event.context.isInternalCall) limitRequestRate(event, path)')
    expect(read('server/plugins/00.public-paths.ts')).toContain('event.context.isInternalCall = isInternalCall')
    expect(HTTP.mediaRequestsPerWindow).toBeGreaterThanOrEqual(30_000)
    expect(HTTP.apiRequestsPerWindow).toBeGreaterThanOrEqual(3_000)
  })

  it('stops the background download when the server is busy, and lets the photos on screen go first', () => {
    const worker = read('server/assets/sw-template.txt')
    expect(worker).toContain('if (response.status === 429 || response.status >= 500) { stop = true; break }')
    expect(worker).toContain('const WARM_PAUSE_MS = 120')
  })
})
