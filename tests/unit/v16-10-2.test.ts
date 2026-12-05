import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { es } from '../../shared/i18n/messages/es'
import { en } from '../../shared/i18n/messages/en'
import {
  DEFAULT_PHOTO_MIN_SIDE, findPhotoMinSideStop, findStoredFloor, isPhotoMinSide, judgePhotoSize, PHOTO_MIN_SIDE_STOPS, planUploadSize,
  readPhotoMinSide,
} from '../../shared/media/photo-min-side'
import { ALL_VARIANT_SIDES, FIRST_PHOTO_TIER, listPhotoTierUrls, listVariantSides, PHOTO_VARIANT_SIDES } from '../../shared/media/photo-tiers'
import { siteSettingsSchema } from '../../shared/validation/admin-site'
import { chooseServedSize } from '../../server/modules/images/served-size'
import { findFieldSection, SETTINGS_SECTION_ICONS } from '../../app/utils/settings-sections'

/** 16.10.2: photos that sharpen without blinking (64 → … → 4096) and the admin's minimum photo size (32 … 8192). */
const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const PHOTO = 'https://cdn.example.com/gifts/a1b2c3d4e5f6/MllfCZk3deNknaj2eduBFg.webp?t=abc.def'

describe('the sizes of a gift photo', () => {
  it('has copies of 64, 128, 256, 512 and 1024 px, and the photo itself (4096)', () => {
    expect(PHOTO_VARIANT_SIDES).toEqual([64, 128, 256, 512, 1024])
    expect(ALL_VARIANT_SIDES).toEqual([16, 64, 128, 256, 512, 1024])
    expect(listVariantSides(4096, 3072, true)).toEqual([64, 128, 256, 512, 1024])
    expect(FIRST_PHOTO_TIER).toBe(64)
  })

  it('climbs 64 → 128 → 256 in lists, up to 1024 in the details and up to the photo in the zoom', () => {
    expect(listPhotoTierUrls(PHOTO, 64, 256).map(url => url.split('/').at(-1))).toEqual([
      'MllfCZk3deNknaj2eduBFg.64.webp?t=abc.def', 'MllfCZk3deNknaj2eduBFg.128.webp?t=abc.def', 'MllfCZk3deNknaj2eduBFg.256.webp?t=abc.def',
    ])
    expect(listPhotoTierUrls(PHOTO, 64, 1024)).toHaveLength(5)
    expect(listPhotoTierUrls(PHOTO, 64, 'full')).toHaveLength(6)
    expect(listPhotoTierUrls(PHOTO, 64, 'full').at(-1)).toBe(PHOTO)
  })

  it('answers a size not made yet with the next larger copy, never kept as that size', () => {
    const older = { kind: 'gift', width: 4096, height: 3072, variants: [256, 512, 1024] }
    expect(chooseServedSize(older, 64)).toEqual({ side: 256, isStandIn: true })
    expect(chooseServedSize(older, 128)).toEqual({ side: 256, isStandIn: true })
    expect(chooseServedSize({ ...older, variants: [64, 128, 256, 512, 1024] }, 64)).toEqual({ side: 64, isStandIn: false })
    expect(chooseServedSize({ ...older, variants: [] }, 64)).toEqual({ side: null, isStandIn: true })
    const avatar = { kind: 'avatar', width: 256, height: 256 }
    expect(chooseServedSize({ ...avatar, variants: [64] }, 16)).toEqual({ side: 64, isStandIn: true })
    expect(chooseServedSize({ ...avatar, variants: [16, 64] }, 512)).toEqual({ side: null, isStandIn: false })
  })

  it('the database accepts the new sizes and older photos get only the copies they lack', () => {
    const migration = read('server/assets/migrations/016_11_photo_sizes.sql')
    expect(migration).toContain('ARRAY[16, 64, 128, 256, 512, 1024]')
    expect(migration).toMatch(/UPDATE images SET variants_done_at = NULL[\s\S]*kind <> 'avatar'[\s\S]*ARRAY\[64, 128\]/)
    expect(migration).not.toMatch(/DELETE|DROP TABLE|DROP COLUMN/)
    expect(read('server/assets/schema/current.sql')).toContain('CHECK (variants <@ ARRAY[16, 64, 128, 256, 512, 1024]::smallint[])')
    expect(read('server/modules/images/image-variants.ts')).toContain('if (made.has(side)) continue')
  })
})

describe('layers instead of swaps (no blinking)', () => {
  const layers = read('app/composables/photo-layers.ts')
  const component = read('app/components/ui/PhotoLayers.vue')

  it('puts the next size on top, invisible, and shows it only once loaded and decoded', () => {
    // 16.11.2: the first size too appears only once complete (the photo's preview is under it)
    expect(component).toContain('return layer.state !== \'loading\'')
    expect(component).toContain('\'opacity-100\' : \'opacity-0\'')
    expect(layers).toContain('await element.decode()')
  })

  it('removes the smaller sizes only once the larger one is fully visible, then loads the next', () => {
    expect(layers).toMatch(/setTimeout\(\(\) => \{[\s\S]*filter\(other => other\.tier >= layer\.tier\)[\s\S]*loadNextSize/)
    expect(layers).toContain('if (!top || top.state !== \'shown\'')
  })

  it('16.11.0: always climbs from the smallest size, one after the other (none is skipped, even if already loaded)', () => {
    expect(layers).not.toContain('shownOnThisPage')
    expect(layers).toContain('tier: top.tier + 1')
    expect(layers).toContain('layers.value = first ? [{ url: first, tier: 0, state: \'loading\' }] : []')
  })

  it('every photo view uses the layers', () => {
    expect(read('app/components/ui/GiftPhoto.vue')).toContain('<PhotoLayers')
    expect(read('app/components/ui/UserAvatar.vue')).toContain('<PhotoLayers')
    const zoom = read('app/components/ui/ImageLightbox.vue')
    expect(zoom).toContain('listPhotoTierUrls(props.src, FIRST_PHOTO_TIER, \'full\')')
    expect(zoom).toContain('<PhotoLayers')
  })
})

describe('the smallest photo accepted', () => {
  it('is a slider from 32 to 8192 px, 256 by default', () => {
    expect(PHOTO_MIN_SIDE_STOPS[0]).toBe(32)
    expect(PHOTO_MIN_SIDE_STOPS.at(-1)).toBe(8192)
    expect(DEFAULT_PHOTO_MIN_SIDE).toBe(256)
    expect(PHOTO_MIN_SIDE_STOPS).toContain(4096)
    expect([...PHOTO_MIN_SIDE_STOPS].sort((first, second) => first - second)).toEqual([...PHOTO_MIN_SIDE_STOPS])
    expect(readPhotoMinSide(undefined)).toBe(256)
    expect(readPhotoMinSide(300)).toBe(256)
    expect(readPhotoMinSide(8192)).toBe(8192)
    expect(PHOTO_MIN_SIDE_STOPS[findPhotoMinSideStop(256)]).toBe(256)
    expect(PHOTO_MIN_SIDE_STOPS[findPhotoMinSideStop(300)]).toBe(256)
  })

  it('is saved only as one of the slider values', () => {
    expect(siteSettingsSchema.safeParse({ photoMinSide: 8192 }).success).toBe(true)
    expect(siteSettingsSchema.safeParse({ photoMinSide: 32 }).success).toBe(true)
    expect(siteSettingsSchema.safeParse({ photoMinSide: 300 }).success).toBe(false)
    expect(siteSettingsSchema.safeParse({ photoMinSide: 16 }).success).toBe(false)
    expect(isPhotoMinSide(16384)).toBe(false)
  })

  it('refuses photos under it on either side, and photos too long to keep', () => {
    expect(judgePhotoSize({ width: 300, height: 200 }, 256, true)).toBe('tooSmall')
    expect(judgePhotoSize({ width: 300, height: 300 }, 256, true)).toBe('ok')
    expect(judgePhotoSize({ width: 8000, height: 300 }, 256, true)).toBe('tooLong')
    expect(judgePhotoSize({ width: 1000, height: 40 }, 32, true)).toBe('ok')
    expect(judgePhotoSize({ width: 8000, height: 40 }, 32, true)).toBe('tooLong')
    expect(judgePhotoSize({ width: 5000, height: 5000 }, 8192, true)).toBe('tooSmall')
    expect(judgePhotoSize({ width: 9000, height: 8192 }, 8192, true)).toBe('ok')
    expect(findStoredFloor(32)).toBe(32)
    expect(findStoredFloor(8192)).toBe(256)
  })

  it('sends a large photo fitting 4096, or just large enough for the minimum (the server scales it down)', () => {
    expect(planUploadSize({ width: 4000, height: 3000 }, 256)).toEqual({ width: 4000, height: 3000 })
    expect(planUploadSize({ width: 8000, height: 6000 }, 256)).toEqual({ width: 4096, height: 3072 })
    expect(planUploadSize({ width: 8000, height: 6000 }, 4096)).toEqual({ width: 5461, height: 4096 })
    expect(planUploadSize({ width: 10000, height: 9000 }, 8192)).toEqual({ width: 9102, height: 8192 })
    for (const minSide of PHOTO_MIN_SIDE_STOPS) {
      for (const [width, height] of [[minSide, minSide * 3], [minSide * 7 + 3, minSide + 1], [12_345, 9_876]] as const) {
        if (width < minSide || height < minSide) continue
        const sent = planUploadSize({ width, height }, minSide)
        expect(Math.min(sent.width, sent.height)).toBeGreaterThanOrEqual(minSide)
        expect(sent.width).toBeLessThanOrEqual(width)
        expect(sent.height).toBeLessThanOrEqual(height)
      }
    }
  })

  it('has its own settings group with the camera icon, and texts in both languages', () => {
    expect(findFieldSection('photoMinSide')).toBe('photos')
    expect(SETTINGS_SECTION_ICONS.photos).toBe('camera')
    expect(es.admin.settings.sections.photos.tab).toBe('Fotos')
    expect(en.admin.settings.sections.photos.tab).toBe('Photos')
    expect(es.image.dropHint).toContain('{min}')
    expect(en.image.deviceLimit).toContain('{width}')
    expect(read('server/modules/gift-photos/gift-photo-upload.ts')).toContain('(await getSiteSettings()).photoMinSide')
    expect(read('server/modules/extra-gifts/extra-gift-service.ts')).toContain('processUploadedGiftPhoto')
  })
})
