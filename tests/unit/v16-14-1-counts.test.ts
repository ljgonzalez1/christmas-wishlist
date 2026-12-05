import { describe, expect, it } from 'vitest'
import type { Gift, GiftGroupRef, GiftReservation } from '../../shared/contracts/gift'
import { computeOwnShare } from '../../shared/domain/gift-share'
import { countGiftEntries } from '../../app/utils/gift-entries'
import { buildGivingRows, summarizeSeason } from '../../app/utils/gift-summary'

/** 16.14.1: a group of options or a combined gift is one gift wherever gifts are counted. */
function buildGift(overrides: Partial<Gift>): Gift {
  return {
    id: 'gift', kind: 'item', money: null, giftCard: null, units: { quantity: 1, partialOk: true, free: null, held: 0 }, group: null, optionPosition: null,
    part: null, alternative: null, recommendationsSeen: false, ownerId: 'owner', ownerPublicId: 'a00000000001', ownerName: 'María', name: 'Libro', price: 10000,
    salePrice: null, url: null, store: null, altUrl: null, altStore: null, notes: null, variant: null, priority: 1, categoryId: null, secondhandOk: false,
    photoUrl: null, photos: [], received: false, isClaimed: null, isWithdrawn: false, revealedGivers: [], hiddenGivers: 0, reservation: null,
    createdAt: '2026-12-01', updatedAt: '2026-12-01', ...overrides,
  }
}

function buildReservation(overrides: Partial<GiftReservation> = {}): GiftReservation {
  return {
    reservedByMe: true, reserverName: 'Luis', quantity: 1, amount: null, paidAmount: null, status: 'reserved', note: null, reservedAt: '2026-12-01',
    participants: [], reserverShareBasisPoints: 10000, reserverAmount: 10000, freeBasisPoints: 0, revealGiver: null, ...overrides,
  }
}

const HATS: GiftGroupRef = { id: 'hats', name: 'Gorro', kind: 'options' }
const KIT: GiftGroupRef = { id: 'kit', name: 'Kit', kind: 'set' }
const PART = { id: 'p', label: null, position: 0, pickMin: 1, pickMax: 1 }

describe('16.14.1 counting gifts', () => {
  it('3 options of 15, a pack, an item and money are 4; another pack makes 5', () => {
    const options = Array.from({ length: 15 }, (_, index) => buildGift({ id: `hat-${index}`, group: HATS }))
    const pack = ['easel', 'brushes', 'card'].map(id => buildGift({ id, group: KIT }))
    const wishes = [...options, ...pack, buildGift({ id: 'scarf' }), buildGift({ id: 'cash', kind: 'money', price: null })]
    expect(countGiftEntries(wishes)).toBe(4)
    const another = Array.from({ length: 30 }, (_, index) => buildGift({ id: `lamp-${index}`, group: { id: 'reading', name: 'Lectura', kind: 'set' } }))
    expect(countGiftEntries([...wishes, ...another])).toBe(5)
    expect(summarizeSeason([...wishes, ...another], [], []).wishCount).toBe(5)
  })

  it('what one gives: a pack once, two options of one group once', () => {
    const rows = buildGivingRows([
      buildGift({ id: 'easel', group: KIT, part: PART, alternative: { id: 'a', position: 0, units: 1 }, reservation: buildReservation() }),
      buildGift({ id: 'brushes', group: KIT, part: { ...PART, id: 'q', position: 1 }, alternative: { id: 'b', position: 0, units: 1 }, reservation: buildReservation() }),
      buildGift({ id: 'grey', group: HATS, reservation: buildReservation() }),
      buildGift({ id: 'blue', group: HATS, reservation: buildReservation({ status: 'bought' }) }),
      buildGift({ id: 'scarf', reservation: buildReservation() }),
    ], computeOwnShare)
    const figures = summarizeSeason([], rows, [])
    expect(figures.givingCount).toBe(3)
    // Still to buy: the pack, the hats (one of them) and the scarf
    expect(figures.toBuy).toBe(3)
  })
})
