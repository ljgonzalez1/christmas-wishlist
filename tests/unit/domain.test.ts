import { describe, expect, it } from 'vitest'
import { allocateShares, computeRemainingShare } from '../../shared/domain/split-shares'
import { computeSplitExpiry } from '../../shared/domain/split-expiry'
import { buildDisplayClasses, decodeDisplayPreferences, DEFAULT_DISPLAY_PREFERENCES, encodeDisplayPreferences } from '../../shared/domain/display-preferences'
import { validateAddress } from '../../shared/domain/address'

describe('split shares', () => {
  it('splits money exactly (largest remainder) and gives the rest to the reserver', () => {
    const shares = allocateShares(10_000, [{ key: 'ana', basisPoints: 3333 }, { key: 'luis', basisPoints: 3333 }], 'reserver')
    const total = shares.reduce((sum, share) => sum + share.amount, 0)
    expect(total).toBe(10_000)
    expect(shares.find(share => share.key === 'reserver')!.basisPoints).toBe(3334)
  })

  it('never goes above 100 %', () => {
    expect(() => allocateShares(1000, [{ key: 'ana', basisPoints: 6000 }, { key: 'luis', basisPoints: 5000 }], 'reserver')).toThrow()
    expect(computeRemainingShare([2500, 2500])).toBe(5000)
  })

  it('invitations expire on 26 December at the latest', () => {
    const lateNovember = Date.UTC(2026, 11, 24, 12)
    const expiry = computeSplitExpiry(lateNovember, 12, 'America/Santiago')
    expect(expiry.getTime()).toBeLessThanOrEqual(Date.UTC(2026, 11, 27, 3))
  })
})

describe('display preferences', () => {
  it('round-trips through the cookie', () => {
    const preferences = { ...DEFAULT_DISPLAY_PREFERENCES, motion: 'reduced' as const, textScale: 1.3 as const, readingFont: true }
    expect(decodeDisplayPreferences(encodeDisplayPreferences(preferences))).toEqual(preferences)
    expect(decodeDisplayPreferences('garbage')).toBeNull()
  })

  it('becomes <html> classes', () => {
    expect(buildDisplayClasses({ ...DEFAULT_DISPLAY_PREFERENCES, glass: false })).toBe('motion-auto no-glass')
  })
})

describe('addresses', () => {
  it('keeps only the fields of the country and checks its postal code', () => {
    const chile = validateAddress({ country: 'CL', line1: 'Av. Siempre Viva 742', district: 'Ñuñoa', region: 'RM', city: 'ignored' })
    expect(chile.address?.city).toBeNull()
    expect(chile.errors).toEqual({})
    expect(validateAddress({ country: 'US', line1: '1 Main St', city: 'Austin', region: 'TX', postalCode: 'ABC' }).errors.postalCode).toBeDefined()
  })

  it('rejects countries that are not supported', () => {
    expect(validateAddress({ country: 'FR', line1: '1 rue' }).errors.country).toBeDefined()
  })
})
