import { describe, expect, it } from 'vitest'
import { findLockedGiftChanges } from '../../shared/domain/claimed-gift-edits'
import { buildPhotoTierUrl, listPhotoTierUrls, listVariantSides } from '../../shared/media/photo-tiers'
import { maskSecrets } from '../../server/core/logging/redact'
import { readPhotoKeyImageId, isValidFileKey } from '../../server/modules/storage/file-keys'
import { isSessionShared } from '../../shared/network/api-bases'

const OWNER = '0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d'
const IMAGE = 'MllfCZk3deNknaj2eduBFg'

describe('photo sizes: 64 (16.10.2), 128 (16.10.2), 256, 512, 1024 and the photo, never enlarged', () => {
  it('only makes the copies smaller than the photo', () => {
    expect(listVariantSides(4000, 3000)).toEqual([64, 128, 256, 512, 1024])
    expect(listVariantSides(800, 600)).toEqual([64, 128, 256, 512])
    expect(listVariantSides(200, 900)).toEqual([64, 128, 256, 512])
    expect(listVariantSides(256, 200)).toEqual([64, 128])
  })

  it('names each size next to the photo and keeps the signed token', () => {
    const url = `https://cdn.example.com/gifts/a1b2c3d4e5f6/${IMAGE}.webp?t=abc.def`
    expect(buildPhotoTierUrl(url, 512)).toBe(`https://cdn.example.com/gifts/a1b2c3d4e5f6/${IMAGE}.512.webp?t=abc.def`)
    expect(buildPhotoTierUrl(url, 'full')).toBe(url)
    expect(listPhotoTierUrls(url, 256, 1024)).toHaveLength(3)
    expect(listPhotoTierUrls(url, 1024, 'full')).toEqual([buildPhotoTierUrl(url, 1024), url])
  })

  it('leaves pictures that are not photos alone (default pictures, icons)', () => {
    expect(listPhotoTierUrls('/assets/gift-default.svg', 256, 1024)).toEqual(['/assets/gift-default.svg'])
  })

  it('stores the copies under the photo\'s own key, and the housekeeping knows whose they are', () => {
    expect(isValidFileKey('gifts', `${OWNER}/${IMAGE}.512.webp`)).toBe(true)
    expect(isValidFileKey('gifts', `${OWNER}/${IMAGE}.300.webp`)).toBe(false)
    expect(readPhotoKeyImageId(`${OWNER}/${IMAGE}.1024.webp`)).toBe(IMAGE)
    expect(readPhotoKeyImageId(`${OWNER}/${IMAGE}.webp`)).toBe(IMAGE)
  })
})

describe('a claimed gift keeps what is being given', () => {
  const gift = { name: 'Bicicleta', price: 100000, url: null, store: 'Tienda', notes: 'Roja', variant: 'M', priority: 2, quantity: 1, categoryId: 3, secondhandOk: false }

  it('lets the description, size/model, priority and shop change', () => {
    expect(findLockedGiftChanges(gift, { notes: 'Azul', variant: 'L', priority: 3, store: 'Otra', received: true })).toEqual([])
  })

  it('refuses a new name, quantity or price, but not the same values sent again', () => {
    expect(findLockedGiftChanges(gift, { name: 'Moto', quantity: 2, price: 1 })).toEqual(['name', 'quantity', 'price'])
    expect(findLockedGiftChanges(gift, { name: 'Bicicleta', quantity: 1, price: 100000, url: null })).toEqual([])
    expect(findLockedGiftChanges(gift, { newGroupName: 'Ruedas' })).toEqual(['newGroupName'])
  })
})

describe('no secret reaches a log line', () => {
  it('hides credentials in an address, signed photo tokens, tokens of one-time links and JWTs', () => {
    const line = maskSecrets('GET /auth?username=ana&password=Secreto123 /cdn/gifts/x/y.webp?t=WZqG.LR4D /r/aBcDeFgHiJkLmNoPqRsT eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJlLXRleHQ')
    expect(line).not.toContain('Secreto123')
    expect(line).not.toContain('username=ana')
    expect(line).not.toContain('WZqG.LR4D')
    expect(line).not.toContain('aBcDeFgHiJkLmNoPqRsT')
    expect(line).toContain('[jwt]')
  })
})

describe('the session reaches the pages\' own host', () => {
  it('is shared on the same host or inside the session domain only', () => {
    expect(isSessionShared('regalos.familita.cl', 'regalos.familita.cl', '')).toBe(true)
    expect(isSessionShared('regalos.familita.cl', 'api.navidad.familita.cl', '')).toBe(false)
    expect(isSessionShared('regalos.familita.cl', 'api.navidad.familita.cl', '.familita.cl')).toBe(true)
    expect(isSessionShared('10.0.18.7', 'api.navidad.familita.cl', '.familita.cl')).toBe(false)
  })
})
