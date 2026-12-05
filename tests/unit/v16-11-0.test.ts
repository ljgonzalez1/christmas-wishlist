import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Gift, GiftReservation } from '../../shared/contracts/gift'
import { computeOwnShare } from '../../shared/domain/gift-share'
import { buildGivingRows, groupWishes, sortByPriority } from '../../app/utils/gift-summary'
import { isBeyondProtectedZone, measureCloseDuration, measureProtectedMargin, MODAL_CLOSE_MS } from '../../app/utils/modal-dismiss'

/** 16.11.0: modals keep a protected margin and fade out; photos always climb; admin icons; the new summary. */
const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const isPresent = (path: string): boolean => existsSync(new URL(`../../${path}`, import.meta.url))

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

function buildClassList(...names: string[]): { classList: DOMTokenList } {
  return { classList: { contains: (name: string) => names.includes(name) } as unknown as DOMTokenList }
}

describe('16.11.0 a click outside a modal', () => {
  const panel = { left: 400, top: 200, right: 1000, bottom: 700 }

  it('keeps an invisible margin for a mouse, none for a finger', () => {
    expect(measureProtectedMargin('touch', { width: 1920, height: 1080 })).toBe(0)
    expect(measureProtectedMargin('mouse', { width: 1920, height: 1080 })).toBe(130)
    expect(measureProtectedMargin('mouse', { width: 3840, height: 2160 })).toBe(160)
    expect(measureProtectedMargin('pen', { width: 800, height: 400 })).toBe(64)
  })

  it('closes only beyond the modal and its margin', () => {
    expect(isBeyondProtectedZone({ x: 300, y: 400 }, panel, 130)).toBe(false)
    expect(isBeyondProtectedZone({ x: 1100, y: 750 }, panel, 130)).toBe(false)
    expect(isBeyondProtectedZone({ x: 260, y: 400 }, panel, 130)).toBe(true)
    expect(isBeyondProtectedZone({ x: 700, y: 840 }, panel, 130)).toBe(true)
    expect(isBeyondProtectedZone({ x: 390, y: 400 }, panel, 0)).toBe(true)
  })

  it('needs the press to begin and end beyond the margin; ✕ and Esc always close', () => {
    const modal = read('app/components/ui/BaseModal.vue')
    expect(modal).toContain('@pointerdown="rememberPress"')
    expect(modal).toContain('@cancel.prevent="requestClose"')
    expect(modal).toContain('measureProtectedMargin')
  })
})

describe('16.11.0 a modal fades out', () => {
  it('takes a short moment, nothing when animations are off or reduced', () => {
    expect(MODAL_CLOSE_MS).toBeGreaterThanOrEqual(150)
    expect(MODAL_CLOSE_MS).toBeLessThanOrEqual(300)
    expect(measureCloseDuration(buildClassList('motion-full'), false)).toBe(MODAL_CLOSE_MS)
    expect(measureCloseDuration(buildClassList('motion-off'), false)).toBe(0)
    expect(measureCloseDuration(buildClassList('motion-reduced'), false)).toBe(0)
    expect(measureCloseDuration(buildClassList('motion-auto'), true)).toBe(0)
    expect(measureCloseDuration(buildClassList('motion-auto'), false)).toBe(MODAL_CLOSE_MS)
    expect(measureCloseDuration(null, false)).toBe(0)
  })

  it('fades the modal and the blurred layer together, to nothing', () => {
    const css = read('app/assets/css/main.css')
    expect(css).toContain('@keyframes ln-backdrop-out { to { opacity: 0; } }')
    expect(css).toContain('dialog.ln-modal.is-closing::backdrop')
    expect(css).toContain('dialog.ln-modal.is-closing > .ln-modal-panel')
    expect(read('app/components/ui/BaseModal.vue')).toContain('createPanelSnapshot')
  })
})

describe('16.11.0 photos always climb from the smallest size', () => {
  it('starts at the first size and loads the next one only after the last is shown', () => {
    const layers = read('app/composables/photo-layers.ts')
    expect(layers).toContain('tier: 0')
    expect(layers).toContain('tier: top.tier + 1')
    expect(layers).not.toContain('findReadyTier')
    expect(layers).not.toContain('skipAhead')
  })
})

describe('16.11.0 icons with a gear for a signed-in admin', () => {
  const files = [
    'admin-favicon.svg', 'admin-favicon.png', 'admin-icon-32.png', 'admin-icon-192.png', 'admin-icon-512.png', 'admin-maskable-512.png',
    'admin-apple-touch-icon.png', 'admin-apple-touch-icon-167.png', 'admin-apple-touch-icon-152.png',
  ]

  it('ships every admin icon, drawn from the usual ones', () => {
    for (const file of files) expect(isPresent(`server/assets/site/${file}`)).toBe(true)
    expect(read('server/assets/site/admin-favicon.svg')).toContain('<svg')
    expect(read('scripts/generate-icons.mjs')).toContain('generate-admin-icons.mjs')
  })

  it('swaps the page icons and the install manifest while an admin is signed in', () => {
    const app = read('app/app.vue')
    for (const key of ['favicon-ico', 'favicon-svg', 'favicon-png', 'apple-touch-180', 'manifest']) {
      expect(app).toContain(`key: '${key}'`)
      expect(read('nuxt.config.ts')).toContain(`key: '${key}'`)
    }
    expect(app).toContain('/manifest.webmanifest?variant=admin')
    expect(read('server/routes/manifest.webmanifest.get.ts')).toContain('variant === \'admin\'')
    expect(read('server/modules/site-files/web-manifest.ts')).toContain('variant === \'admin\'')
  })
})

describe('16.11.0 the summary', () => {
  it('has no title or greeting on top', () => {
    const hero = read('app/components/summary/SummaryHero.vue')
    expect(hero).not.toContain('summary.hello')
    expect(hero).not.toContain('summary.title')
    expect(read('app/pages/summary.vue').indexOf('SummaryGivingCard')).toBeLessThan(read('app/pages/summary.vue').indexOf('SummaryWishesCard'))
  })

  it('sorts by stars, keeping the order otherwise', () => {
    const sorted = sortByPriority([{ id: 'a', priority: 1 }, { id: 'b', priority: 3 }, { id: 'c', priority: 1 }, { id: 'd', priority: 3 }])
    expect(sorted.map(entry => entry.id)).toEqual(['b', 'd', 'a', 'c'])
  })

  it('gives what to give the most wanted first, with how many', () => {
    const set = { id: 'set', name: 'Útiles', kind: 'set' as const }
    const rows = buildGivingRows([
      buildGift({ id: 'book', priority: 1, reservation: buildReservation({ quantity: 2 }) }),
      buildGift({ id: 'socks', priority: 3, reservation: buildReservation({ quantity: 1 }) }),
      buildGift({ id: 'cash', kind: 'money', price: null, priority: 2, money: { min: 0, max: 50000, myPledge: { amount: 20000, note: null, updatedAt: '2026-12-01' }, otherPledges: null } }),
      buildGift({ id: 'b', group: set, priority: 2, reservation: buildReservation({ quantity: 2 }), part: { id: 'p', label: null, position: 0, pickMin: 1, pickMax: 1 }, alternative: { id: 'alt', position: 0, units: 3 } }),
      buildGift({ id: 'c', group: set, priority: 1, reservation: buildReservation({ quantity: 4 }), part: { id: 'p', label: null, position: 0, pickMin: 1, pickMax: 1 }, alternative: { id: 'alt', position: 0, units: 3 } }),
    ], computeOwnShare)
    expect(rows.map(row => [row.key, row.priority, row.quantity])).toEqual([
      ['socks', 3, 1], ['cash', 2, null], ['set-set', 2, 2], ['book', 1, 2],
    ])
  })

  it('shows the wishes of a group together, in the group\'s order, the most wanted first', () => {
    const colors = { id: 'colors', name: 'Cartera', kind: 'options' as const }
    const kit = { id: 'kit', name: 'Útiles', kind: 'set' as const }
    const entries = groupWishes([
      buildGift({ id: 'pen', priority: 2 }),
      buildGift({ id: 'red', group: colors, optionPosition: 1, priority: 1 }),
      buildGift({ id: 'blue', group: colors, optionPosition: 0, priority: 3 }),
      buildGift({ id: 'ruler', group: kit, priority: 1, part: { id: 'p2', label: null, position: 1, pickMin: 1, pickMax: 1 }, alternative: { id: 'a2', position: 0, units: 1 } }),
      buildGift({ id: 'pencil', group: kit, priority: 2, part: { id: 'p1', label: null, position: 0, pickMin: 1, pickMax: 1 }, alternative: { id: 'a1', position: 0, units: 1 } }),
    ])
    expect(entries.map(entry => [entry.key, entry.priority, entry.gifts.map(gift => gift.id)])).toEqual([
      ['colors', 3, ['blue', 'red']], ['pen', 2, ['pen']], ['kit', 2, ['pencil', 'ruler']],
    ])
  })
})
