import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MAX_GIFT_PHOTOS } from '../../shared/constants/limits'
import { giftCreateSchema, giftUpdateSchema } from '../../shared/validation/gift'
import { giftPhotoOrderSchema } from '../../shared/validation/gift-photos'
import { saveGiftPhotos, type PhotoCalls, type PhotoSlot } from '../../app/utils/gift-photo-plan'
import { buildSubmittedValues, createEmptyGiftForm } from '../../app/utils/gift-form-values'

const PHOTO_IDS = ['AAAAAAAAAAAAAAAAAAAAAA', 'BBBBBBBBBBBBBBBBBBBBBB', 'CCCCCCCCCCCCCCCCCCCCCC']
const RULES = {
  giftFieldModes: {
    item: { name: 'required', price: 'optional', link: 'optional', photo: 'optional', category: 'optional', notes: 'optional', variant: 'optional' },
    money: { name: 'off', amountMin: 'optional', notes: 'optional' },
    giftcard: { name: 'optional', amountMin: 'optional', link: 'optional', store: 'optional', category: 'off', notes: 'optional' },
  },
  quantityMode: 'available',
  amountLimits: { maximum: 100_000_000, moneyDefaultMax: 0, giftcardDefaultMax: 0 },
} as unknown as Parameters<typeof createEmptyGiftForm>[1]

/** A fake server: the gift's photos in order, and every call made. */
function buildServer(saved: string[], failingUploads = 0) {
  const state = { photos: [...saved], calls: [] as string[], uploads: 0, failing: failingUploads }
  const calls: PhotoCalls = {
    arrange: async (order) => {
      state.calls.push(`arrange:${order.join(',')}`)
      state.photos = [...order]
    },
    add: async (upload) => {
      if (state.failing > 0) {
        state.failing--
        throw new Error('network')
      }
      if (state.photos.length >= MAX_GIFT_PHOTOS) throw new Error('full')
      const id = `new${++state.uploads}`
      state.calls.push(`add:${upload.file.name}`)
      state.photos.push(id)
      return id
    },
  }
  return { state, calls }
}

function buildSavedSlot(id: string): PhotoSlot {
  return { key: id, savedId: id, url: `https://cdn/${id}.webp`, upload: null }
}

function buildNewSlot(name: string): PhotoSlot {
  return { key: name, savedId: null, url: `blob:${name}`, upload: { file: new File(['x'], name), metadata: null } }
}

describe('saving an item\'s photos from the form', () => {
  it('does nothing when nothing changed, and only arranges when the order changed', async () => {
    const same = buildServer(PHOTO_IDS)
    await saveGiftPhotos(same.calls, PHOTO_IDS, PHOTO_IDS.map(buildSavedSlot))
    expect(same.state.calls).toEqual([])
    const reordered = buildServer(PHOTO_IDS)
    await saveGiftPhotos(reordered.calls, PHOTO_IDS, [PHOTO_IDS[2]!, PHOTO_IDS[0]!].map(buildSavedSlot))
    expect(reordered.state.photos).toEqual([PHOTO_IDS[2], PHOTO_IDS[0]])
  })

  it('removes first, then uploads, then puts a new photo first when it was made the main one', async () => {
    const server = buildServer(PHOTO_IDS)
    await saveGiftPhotos(server.calls, PHOTO_IDS, [buildNewSlot('front.jpg'), buildSavedSlot(PHOTO_IDS[1]!)])
    expect(server.state.calls).toEqual([`arrange:${PHOTO_IDS[1]}`, 'add:front.jpg', `arrange:new1,${PHOTO_IDS[1]}`])
    expect(server.state.photos).toEqual(['new1', PHOTO_IDS[1]])
  })

  it('keeps one old photo until a new one is in when every photo is replaced (a required photo is never missing)', async () => {
    const server = buildServer(PHOTO_IDS)
    await saveGiftPhotos(server.calls, PHOTO_IDS, [buildNewSlot('a.jpg'), buildNewSlot('b.jpg')])
    expect(server.state.calls[0]).toBe(`arrange:${PHOTO_IDS[0]}`)
    expect(server.state.photos).toEqual(['new1', 'new2'])
  })

  it('replaces 7 photos by 7 new ones without going over the limit', async () => {
    const seven = Array.from({ length: MAX_GIFT_PHOTOS }, (_, index) => `old${index}`)
    const server = buildServer(seven)
    const fresh = Array.from({ length: MAX_GIFT_PHOTOS }, (_, index) => buildNewSlot(`n${index}.jpg`))
    expect(await saveGiftPhotos(server.calls, seven, fresh)).toBe(0)
    expect(server.state.photos).toEqual(['new1', 'new2', 'new3', 'new4', 'new5', 'new6', 'new7'])
  })

  it('reports the uploads that failed and saves the rest in order', async () => {
    const server = buildServer([PHOTO_IDS[0]!], 1)
    const failures = await saveGiftPhotos(server.calls, [PHOTO_IDS[0]!], [buildSavedSlot(PHOTO_IDS[0]!), buildNewSlot('a.jpg'), buildNewSlot('b.jpg')])
    expect(failures).toBe(1)
    expect(server.state.photos).toEqual([PHOTO_IDS[0], 'new1'])
  })
})

describe('photo order requests', () => {
  it('accepts up to 7 different ids and nothing else', () => {
    expect(giftPhotoOrderSchema.safeParse({ order: PHOTO_IDS }).success).toBe(true)
    expect(giftPhotoOrderSchema.safeParse({ order: [] }).success).toBe(true)
    expect(giftPhotoOrderSchema.safeParse({ order: [PHOTO_IDS[0], PHOTO_IDS[0]] }).success).toBe(false)
    expect(giftPhotoOrderSchema.safeParse({ order: Array.from({ length: 8 }, (_, index) => `${'A'.repeat(21)}${index}`) }).success).toBe(false)
    expect(giftPhotoOrderSchema.safeParse({ order: ['../etc/passwd'] }).success).toBe(false)
  })
})

describe('price with discount', () => {
  const base = { acknowledgedNoGuarantee: true, kind: 'item', name: 'Mochila', price: 50_000 } as const

  it('needs the link and stays below the price', () => {
    expect(giftCreateSchema.safeParse({ ...base, url: 'https://tienda.cl/x', salePrice: 39_990 }).success).toBe(true)
    expect(giftCreateSchema.safeParse({ ...base, salePrice: 39_990 }).success).toBe(false)
    expect(giftCreateSchema.safeParse({ ...base, url: 'https://tienda.cl/x', salePrice: 50_000 }).success).toBe(false)
    expect(giftCreateSchema.safeParse({ acknowledgedNoGuarantee: true, kind: 'money', amountMax: 1000, salePrice: 10 }).success).toBe(false)
  })

  it('an edit may send it alone (the server checks it against the saved link and price)', () => {
    expect(giftUpdateSchema.safeParse({ salePrice: 39_990 }).success).toBe(true)
    expect(giftUpdateSchema.safeParse({ price: 30_000, salePrice: 39_990 }).success).toBe(false)
  })

  it('goes away from the form\'s request without a link', () => {
    const values = { ...createEmptyGiftForm('item', RULES), name: 'Mochila', price: 50_000, salePrice: 39_990 }
    expect(buildSubmittedValues(values, RULES).salePrice).toBeNull()
    expect(buildSubmittedValues({ ...values, url: 'https://tienda.cl/x' }, RULES).salePrice).toBe(39_990)
  })
})

describe('16.3 migration', () => {
  const sql = readFileSync(new URL('../../server/assets/migrations/016_03_photos_sale_price.sql', import.meta.url), 'utf8')

  it('only adds: no table, column or row of 16.1 / 16.2 is dropped or rewritten', () => {
    expect(sql).not.toMatch(/\bDROP\b|\bTRUNCATE\b|\bRENAME\b|DELETE FROM (?!gift_photos)|ALTER COLUMN/i)
    expect(sql).toMatch(/ADD COLUMN sale_price bigint;/)
    expect(sql).toMatch(/CREATE TABLE gift_photos/)
  })
})

describe('gift photos: at least 256×256, every size stretched without deforming', () => {
  it('a gift photo gets every copy; a profile photo only the smaller ones', async () => {
    const { listVariantSides } = await import('../../shared/media/photo-tiers')
    const { GIFT_PHOTO_MIN_SIDE } = await import('../../shared/constants/limits')
    expect(GIFT_PHOTO_MIN_SIDE).toBe(256)
    expect(listVariantSides(300, 256, true)).toEqual([64, 128, 256, 512, 1024])
    expect(listVariantSides(800, 600)).toEqual([64, 128, 256, 512])
  })

  it('serves the stretched copy, and stands in only until it is made', async () => {
    const { chooseServedSize } = await import('../../server/modules/images/served-size')
    const small = { kind: 'gift', width: 800, height: 600, variants: [256, 512, 1024] }
    expect(chooseServedSize(small, 1024)).toEqual({ side: 1024, isStandIn: false })
    // Its whole size: the 1024 copy is larger than the photo saved before 16.3
    expect(chooseServedSize(small, null)).toEqual({ side: 1024, isStandIn: false })
    expect(chooseServedSize({ ...small, variants: [] }, 1024)).toEqual({ side: null, isStandIn: true })
    expect(chooseServedSize({ ...small, variants: [] }, null)).toEqual({ side: null, isStandIn: true })
    const big = { kind: 'gift', width: 4096, height: 3072, variants: [256, 512, 1024] }
    expect(chooseServedSize(big, null)).toEqual({ side: null, isStandIn: false })
    const avatar = { kind: 'avatar', width: 256, height: 256, variants: [] }
    expect(chooseServedSize(avatar, 512)).toEqual({ side: null, isStandIn: false })
  })
})
