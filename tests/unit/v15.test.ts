import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Gift } from '#shared/contracts/gift'
import { describeTakeChoice } from '#shared/domain/gift-units'
import { giftCreateSchema, giftUpdateSchema, groupReservationSchema } from '#shared/validation/gift'
import { adminUsernameSchema } from '#shared/validation/admin-accounts'
import { buildPhotoKey } from '../../server/modules/storage/file-keys'
import { FALLBACK_SETTINGS } from '../../app/composables/site-settings'
import { isReachableFromPage, listApiBases } from '../../app/utils/api-bases'
import { probeAnyApi } from '../../app/utils/connectivity-probe'
import { describePriceSpan, groupGiftEntries } from '../../app/utils/gift-entries'
import { buildSubmittedValues, computeGiftChanges, createEmptyGiftForm, readGiftFormValues } from '../../app/utils/gift-form-values'

function buildGift(overrides: Partial<Gift>): Gift {
  return {
    id: 'gift', kind: 'item', money: null, giftCard: null, units: { quantity: 1, partialOk: true, free: 1, held: 0 }, ownerId: 'owner', ownerPublicId: 'a00000000001', ownerName: 'Ana', name: 'Cartera', price: 1000, salePrice: null,
    url: null, store: null, altUrl: null, altStore: null, notes: null, variant: null, priority: 3, categoryId: null, secondhandOk: false, photoUrl: null, photos: [], received: false,
    isClaimed: false, isWithdrawn: false, revealedGivers: [], hiddenGivers: 0, reservation: null, group: null, createdAt: '2026-01-01', updatedAt: '2026-01-01',
    ...overrides,
  }
}

const HANDBAG = { id: '6f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f', name: 'Cartera de cuero' }
const OPTION_ID = '0d9c8b7a-6f5e-4d3c-8b2a-1f0e9d8c7b6a'

describe('groups of options', () => {
  it('shows a group as one card where its first option appears, its options in the order they were added', () => {
    const entries = groupGiftEntries([
      buildGift({ id: 'roja', group: HANDBAG, createdAt: '2026-01-02', price: 39990 }),
      buildGift({ id: 'libro' }),
      buildGift({ id: 'verde', group: HANDBAG, createdAt: '2026-01-01', price: 44990 }),
    ])
    expect(entries.map(entry => entry.key)).toEqual([`group-${HANDBAG.id}`, 'libro'])
    const group = entries[0]
    expect(group?.kind === 'group' ? group.options.map(option => option.id) : []).toEqual(['verde', 'roja'])
    expect(group?.kind === 'group' ? describePriceSpan(group.options) : null).toEqual({ min: 39990, max: 44990 })
  })

  it('takes some of the units (1 red + 1 green) or exactly all that are left when they go together', () => {
    const pool = { quantity: 3, reservedTotal: 0, heldByViewer: 0 }
    expect(describeTakeChoice(pool, { quantityMode: 'available', partialOk: true })).toMatchObject({ min: 1, max: 3 })
    expect(describeTakeChoice({ ...pool, reservedTotal: 2 }, { quantityMode: 'available', partialOk: true })).toMatchObject({ min: 1, max: 1 })
    expect(describeTakeChoice(pool, { quantityMode: 'available', partialOk: false })).toMatchObject({ min: 3, max: 3 })
    expect(describeTakeChoice({ ...pool, reservedTotal: 3 }, { quantityMode: 'available', partialOk: true })).toBeNull()
  })

  it('accepts items only as options, and never a new group and an existing one at once', () => {
    const base = { name: 'Cartera roja', acknowledgedNoGuarantee: true }
    expect(giftCreateSchema.safeParse({ ...base, newGroupName: 'Cartera' }).success).toBe(true)
    expect(giftCreateSchema.safeParse({ ...base, groupId: HANDBAG.id }).success).toBe(true)
    expect(giftCreateSchema.safeParse({ ...base, groupId: HANDBAG.id, newGroupName: 'Otra' }).success).toBe(false)
    // 16.14.0: money and gift cards may join a pack (the server refuses them in a group of options), never a new one of options
    expect(giftCreateSchema.safeParse({ kind: 'money', amountMin: 0, amountMax: 5000, acknowledgedNoGuarantee: true, groupId: HANDBAG.id }).success).toBe(true)
    expect(giftCreateSchema.safeParse({ kind: 'money', amountMin: 0, amountMax: 5000, acknowledgedNoGuarantee: true, newGroupName: 'Otra', newGroupKind: 'options' }).success).toBe(false)
    expect(giftUpdateSchema.safeParse({ groupId: null }).success).toBe(true)
  })

  it('reserves several options at once, each once', () => {
    expect(groupReservationSchema.safeParse({ picks: [{ giftId: OPTION_ID, quantity: 1 }, { giftId: HANDBAG.id, quantity: 2 }] }).success).toBe(true)
    expect(groupReservationSchema.safeParse({ picks: [{ giftId: OPTION_ID, quantity: 1 }, { giftId: OPTION_ID, quantity: 1 }] }).success).toBe(false)
    expect(groupReservationSchema.safeParse({ picks: [] }).success).toBe(false)
  })

  it('starts the form as a single gift, and a preset group as one of its options with its units', () => {
    expect(createEmptyGiftForm('item', FALLBACK_SETTINGS).grouping).toBe('single')
    const preset = createEmptyGiftForm('item', FALLBACK_SETTINGS, { ...HANDBAG, quantity: 3, partialOk: false, optionCount: 4 })
    expect(preset).toMatchObject({ grouping: 'option', groupChoice: 'existing', groupId: HANDBAG.id, quantity: 3, partialOk: false })
  })

  it('sends the units with an edit that moves an option out of its group', () => {
    const option = buildGift({ group: HANDBAG, units: { quantity: 3, partialOk: true, free: 3, held: 0 } })
    const values = { ...readGiftFormValues(option), grouping: 'single' as const }
    const changes = computeGiftChanges(option, buildSubmittedValues(values, FALLBACK_SETTINGS), FALLBACK_SETTINGS)
    expect(changes).toMatchObject({ groupId: null, quantity: 3 })
    const untouched = computeGiftChanges(option, buildSubmittedValues(readGiftFormValues(option), FALLBACK_SETTINGS), FALLBACK_SETTINGS)
    expect(untouched).toEqual({})
  })
})

describe('the admin may change its own username', () => {
  it('needs a valid new username and the current password', () => {
    expect(adminUsernameSchema.safeParse({ newUsername: 'superadmin', currentPassword: 'x' }).success).toBe(true)
    expect(adminUsernameSchema.safeParse({ newUsername: 'super admin', currentPassword: 'x' }).success).toBe(false)
    expect(adminUsernameSchema.safeParse({ newUsername: 'superadmin', currentPassword: '' }).success).toBe(false)
  })

  it('stores photos under the account id, so renaming moves nothing', () => {
    expect(buildPhotoKey('profiles', '6f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f', 'abcdefghijklmnop')).toBe('6f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f/abcdefghijklmnop.webp')
    expect(() => buildPhotoKey('profiles', 'superadmin', 'abcdefghijklmnop')).toThrow()
    expect(() => buildPhotoKey('gifts', '../etc', 'abcdefghijklmnop')).toThrow()
  })
})

describe('API addresses the browser can use (split api.* / cdn.* hosts)', () => {
  const network = { apiEntries: ['http://app:3000/v17', 'https://api.regalos.familita.cl', 'http://10.0.18.0/24:81'] }
  const page = { host: 'regalos.familita.cl', origin: 'https://regalos.familita.cl' }

  it('skips Docker\'s internal name and plain http from an https page', () => {
    expect(isReachableFromPage('http://app:3000', page)).toBe(false)
    expect(isReachableFromPage('http://10.0.18.5:81', page)).toBe(false)
    expect(isReachableFromPage('https://api.regalos.familita.cl', page)).toBe(true)
    expect(isReachableFromPage('http://app:3000', { host: 'app:3000', origin: 'http://app:3000' })).toBe(true)
    expect(isReachableFromPage('http://localhost:3000', { host: '10.0.18.5', origin: 'http://10.0.18.5' })).toBe(true)
    // In the written order; the internal name and the address range (not a concrete address) are skipped
    expect(listApiBases(network, page)).toEqual(['https://api.regalos.familita.cl'])
  })

  describe('the connection check', () => {
    afterEach(() => vi.unstubAllGlobals())

    it('says online when any address answers, even if another one cannot be reached', async () => {
      vi.stubGlobal('fetch', vi.fn(async (url: string) => {
        if (url.startsWith('http://app:3000')) throw new TypeError('Failed to fetch')
        return new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } })
      }))
      expect((await probeAnyApi(['http://app:3000/v1', 'https://api.regalos.familita.cl/v1'], 1000)).outcome).toBe('up')
    })

    it('says unreachable only when every address fails, and server trouble when one answers 500', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }))
      expect((await probeAnyApi(['/api/v1', 'https://api.regalos.familita.cl/v1'], 1000)).outcome).toBe('unreachable')
      vi.stubGlobal('fetch', vi.fn(async (url: string) => {
        if (url.startsWith('/')) throw new TypeError('Failed to fetch')
        return new Response('{}', { status: 500 })
      }))
      expect((await probeAnyApi(['/api/v1', 'https://api.regalos.familita.cl/v1'], 1000)).outcome).toBe('serverDown')
      expect((await probeAnyApi([], 1000)).outcome).toBe('unreachable')
    })
  })
})
