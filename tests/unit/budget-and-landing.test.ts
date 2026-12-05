import { describe, expect, it } from 'vitest'
import { BUDGET_NEAR_RATIO, describeBudgetStatus } from '../../shared/domain/budget-status'
import { PAGE_PATHS } from '../../shared/constants/routes'
import { chooseLandingPath, sanitizeRedirect } from '../../app/utils/navigation-paths'

describe('budget status (navigation marker)', () => {
  it('has no marker without a budget', () => {
    expect(describeBudgetStatus(null, 50_000)).toEqual({ state: 'none', budget: null, spent: 50_000, remaining: null, usedPercent: 0 })
    expect(describeBudgetStatus(0, 0).state).toBe('none')
    // 16.6: a budget of 0 (or a debt) with something spent is over it
    expect(describeBudgetStatus(0, 10)).toMatchObject({ state: 'over', remaining: -10, usedPercent: 100 })
  })

  it('is ok while most of the budget is left', () => {
    expect(describeBudgetStatus(100_000, 40_000)).toMatchObject({ state: 'ok', remaining: 60_000, usedPercent: 40 })
    expect(describeBudgetStatus(100_000, 0).state).toBe('ok')
  })

  it('warns from the near ratio on, the budget itself included', () => {
    expect(describeBudgetStatus(100_000, 100_000 * BUDGET_NEAR_RATIO).state).toBe('near')
    expect(describeBudgetStatus(100_000, 100_000)).toMatchObject({ state: 'near', remaining: 0, usedPercent: 100 })
  })

  it('is over as soon as the spend passes the budget, with a negative remainder', () => {
    expect(describeBudgetStatus(100_000, 100_001)).toMatchObject({ state: 'over', remaining: -1 })
    expect(describeBudgetStatus(50_000, 125_000)).toMatchObject({ state: 'over', remaining: -75_000, usedPercent: 250 })
  })
})

describe('where signing in leads', () => {
  const member = { role: 'user' as const, publicId: 'ana' }
  const admin = { role: 'admin' as const, publicId: 'jefa' }
  const signIn = (user: typeof member | typeof admin, extra: { mustChangePassword?: boolean, isFirstSignIn?: boolean } = {}) => ({
    user: { ...user, id: '1', name: 'X', username: user.publicId } as never,
    mustChangePassword: extra.mustChangePassword ?? false,
    isFirstSignIn: extra.isFirstSignIn ?? false,
  })

  it('sends members to their list and the admin to the panel', () => {
    expect(chooseLandingPath(signIn(member), undefined)).toBe('/members/ana')
    expect(chooseLandingPath(signIn(admin), undefined)).toBe(PAGE_PATHS.admin)
  })

  it('opens the profile the first time', () => {
    expect(chooseLandingPath(signIn(member, { isFirstSignIn: true }), undefined)).toBe(PAGE_PATHS.settings)
    expect(chooseLandingPath(signIn(admin, { isFirstSignIn: true }), undefined)).toBe(PAGE_PATHS.adminProfile)
  })

  it('forces the password change on members before anything else', () => {
    expect(chooseLandingPath(signIn(member, { mustChangePassword: true }), '/explore')).toBe(PAGE_PATHS.newPassword)
    expect(chooseLandingPath(signIn(admin, { mustChangePassword: true }), undefined)).toBe(PAGE_PATHS.admin)
  })

  it('follows an internal "next" and ignores external or oversized ones', () => {
    expect(chooseLandingPath(signIn(member), '/explore?q=lego')).toBe('/explore?q=lego')
    expect(chooseLandingPath(signIn(member), 'https://evil.example/')).toBe('/members/ana')
    expect(chooseLandingPath(signIn(member), '//evil.example/')).toBe('/members/ana')
    expect(sanitizeRedirect(`/${'a'.repeat(5000)}`, '/')).toBe('/')
    expect(sanitizeRedirect(42, '/fallback')).toBe('/fallback')
  })
})
