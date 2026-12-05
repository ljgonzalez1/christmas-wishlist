import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Gift, GiftReservation } from '../../shared/contracts/gift'
import type { ExtraGift } from '../../shared/contracts/spending'
import { LOTTIE_ICONS } from '../../shared/constants/lottie-icons'
import { PAGE_PATHS } from '../../shared/constants/routes'
import { computeOwnShare } from '../../shared/domain/gift-share'
import { buildGivingRows, describeGiftDetails, listOpenWishes, summarizeSeason } from '../../app/utils/gift-summary'
import { estimateWishes } from '../../app/utils/wish-estimates'
import { buildOwnPath, buildPlainOwnPath, decideOwnPath, OWN_PAGES } from '../../app/utils/own-paths'

/** 16.10.0: the summary page (a member's own page between the home page and Explore) and the home page's figures. */
function buildGift(overrides: Partial<Gift>): Gift {
  return {
    id: 'gift', kind: 'item', money: null, giftCard: null, units: { quantity: 1, partialOk: true, free: null, held: 0 }, group: null, optionPosition: null,
    part: null, alternative: null, recommendationsSeen: false, ownerId: 'owner', ownerPublicId: 'a00000000001', ownerName: 'María', name: 'Libro', price: 10000,
    salePrice: null, url: null, store: null, altUrl: null, altStore: null, notes: null, variant: null, priority: 1, categoryId: null, secondhandOk: false,
    photoUrl: null, photos: [], received: false, isClaimed: null, isWithdrawn: false, revealedGivers: [], hiddenGivers: 0, reservation: null,
    createdAt: '2026-12-01', updatedAt: '2026-12-01', ...overrides,
  }
}

function buildReservation(overrides: Partial<GiftReservation>): GiftReservation {
  return {
    reservedByMe: true, reserverName: 'Luis', quantity: 1, amount: null, paidAmount: null, status: 'reserved', note: null, reservedAt: '2026-12-01',
    participants: [], reserverShareBasisPoints: 10000, reserverAmount: 10000, freeBasisPoints: 0, revealGiver: null, ...overrides,
  }
}

function buildExtra(overrides: Partial<ExtraGift>): ExtraGift {
  return {
    id: 'extra', recipient: 'Ana', recipientPublicId: null, name: 'Bufanda', price: 14990, url: null, store: null, notes: null, photoUrl: null,
    status: 'idea', createdAt: '2026-12-01', updatedAt: '2026-12-01', ...overrides,
  }
}

describe('16.10.0 the summary is one of the member\'s own pages', () => {
  const owner = { id: '0b9f5a3e', username: 'luis', publicId: 'k7p2q9abcdef', language: 'es' as const }
  const template = '/me/${USERNAME}/'

  it('lives at /summary, or under the member\'s own prefix', () => {
    expect(OWN_PAGES).toContain('summary')
    expect(PAGE_PATHS.summary).toBe('/summary')
    expect(buildPlainOwnPath('summary', null)).toBe('/summary')
    expect(buildOwnPath(template, 'summary', owner)).toBe('/me/luis/summary')
    expect(buildOwnPath('', 'summary', owner)).toBe('/summary')
  })

  it('sends the plain address and other people\'s prefixes to the member\'s own one', () => {
    expect(decideOwnPath({ path: '/summary', ownPage: null, template, owner })).toEqual({ kind: 'redirect', path: '/me/luis/summary' })
    expect(decideOwnPath({ path: '/me/ana/summary', ownPage: 'summary', template, owner })).toEqual({ kind: 'redirect', path: '/me/luis/summary' })
    expect(decideOwnPath({ path: '/me/luis/summary', ownPage: 'summary', template, owner })).toEqual({ kind: 'keep', accessPath: '/summary' })
    expect(decideOwnPath({ path: '/me/luis/summary/more', ownPage: 'summary', template, owner })).toEqual({ kind: 'missing' })
  })

  it('has its own animation and navigation icon', () => {
    expect(LOTTIE_ICONS).toContain('table')
    const animation = JSON.parse(readFileSync('server/assets/site/lottie-summary.json', 'utf8')) as { markers: { cm: string }[] }
    expect(animation.markers.map(marker => marker.cm)).toEqual(['intro', 'loop'])
    expect(JSON.parse(readFileSync('server/assets/site/lottie-icon-table.json', 'utf8'))).toMatchObject({ w: 48, h: 48 })
  })
})

describe('16.10.0 what the summary shows', () => {
  it('keeps the open wishes and adds them up at their asked prices', () => {
    const wishes = [
      buildGift({ id: 'pen', price: 34990 }),
      buildGift({ id: 'socks', price: 3000, units: { quantity: 3, partialOk: true, free: null, held: 0 } }),
      buildGift({ id: 'card', kind: 'giftcard', price: null, giftCard: { min: 30000, max: 50000 } }),
      buildGift({ id: 'old', received: true }),
    ]
    expect(listOpenWishes(wishes).map(gift => gift.id)).toEqual(['pen', 'socks', 'card'])
    // 16.11.1: a range (the gift card from its minimum to its maximum)
    expect(estimateWishes(listOpenWishes(wishes))).toEqual({ count: 3, min: 34990 + 9000 + 30000, max: 34990 + 9000 + 50000 })
    expect(describeGiftDetails({ variant: 'Turquesa, punta EF', notes: ' Para mis cuadernos ' })).toBe('Turquesa, punta EF · Para mis cuadernos')
    expect(describeGiftDetails({ variant: null, notes: '' })).toBe('')
  })

  it('one row per gift given, a combined gift as one row, with what to release and the member\'s part', () => {
    const book = buildGift({ id: 'book', ownerPublicId: 'maria0000001', price: 22990, reservation: buildReservation({ reserverAmount: 22990, status: 'purchased' }) })
    const shared = buildGift({
      id: 'phones', ownerPublicId: 'pedro0000001', ownerName: 'Pedro', price: 39990,
      reservation: buildReservation({ reservedByMe: false, reserverName: 'Ana', participants: [{ id: 'me', name: 'Luis', avatarUrl: null, shareBasisPoints: 5000, suggestedBasisPoints: null, amount: 19995, status: 'accepted', expiresAt: null, isMe: true, revealToOwner: null }] }),
    })
    const money = buildGift({ id: 'cash', kind: 'money', price: null, money: { min: 0, max: 50000, myPledge: { amount: 20000, note: null, updatedAt: '2026-12-01' }, otherPledges: null } })
    const set = { id: 'set', name: 'Útiles', kind: 'set' as const }
    const elementA = buildGift({ id: 'a', group: set, price: 1000, reservation: buildReservation({ quantity: 5, reserverAmount: 5000 }), part: { id: 'p1', label: null, position: 0, pickMin: 1, pickMax: 1 }, alternative: { id: 'alt-a', position: 0, units: 5 } })
    const elementD = buildGift({ id: 'd', group: set, price: 500, reservation: buildReservation({ reserverAmount: 500, status: 'purchased' }), part: { id: 'p2', label: null, position: 1, pickMin: 1, pickMax: 1 }, alternative: { id: 'alt-d', position: 0, units: 1 } })
    const rows = buildGivingRows([book, shared, money, elementA, elementD], computeOwnShare)
    expect(rows.map(row => [row.key, row.release, row.status, row.share, row.total, row.isShared])).toEqual([
      ['book', 'gift', 'purchased', 22990, 22990, false],
      ['phones', null, null, 19995, 39990, true],
      ['cash', 'pledge', null, 20000, 20000, false],
      ['set-set', 'set', 'reserved', 5500, 5500, false],
    ])
    expect(rows[3]!.gifts.map(gift => gift.id)).toEqual(['a', 'd'])
  })

  it('sums the season for the home page', () => {
    const rows = buildGivingRows([
      buildGift({ id: 'one', ownerPublicId: 'maria0000001', reservation: buildReservation({}) }),
      buildGift({ id: 'two', ownerPublicId: 'maria0000001', reservation: buildReservation({ status: 'wrapped' }) }),
      buildGift({ id: 'three', ownerPublicId: 'pedro0000001', reservation: buildReservation({ status: 'purchased' }) }),
    ], computeOwnShare)
    const figures = summarizeSeason([buildGift({ price: 1000 }), buildGift({ received: true })], rows, [buildExtra({}), buildExtra({ status: 'purchased', price: 10 })])
    expect(figures).toEqual({ wishCount: 1, wishRange: { min: 1000, max: 1000 }, givingCount: 3, givingPeople: 2, toBuy: 2, extrasCount: 2, extrasTotal: 15000 })
  })
})
