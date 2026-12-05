import { describe, expect, it } from 'vitest'
import { PAGE_PATHS } from '../../shared/constants/routes'
import { decideAccess, type AccessRequest } from '../../app/utils/access-rules'
import { buildSignInPath, sanitizeRedirect } from '../../app/utils/navigation-paths'

const MEMBER = { role: 'user' as const, publicId: 'abcdef123456', mustChangePassword: false }
const ADMIN = { role: 'admin' as const, publicId: '000000000000', mustChangePassword: false }

function buildRequest(path: string, overrides: Partial<AccessRequest> = {}): AccessRequest {
  return { path, fullPath: path, account: null, isImpersonating: false, isMaintenance: false, isSetupPending: false, ...overrides }
}

describe('page access', () => {
  it('sends every page to the setup while it is pending, and away from it once done', () => {
    expect(decideAccess(buildRequest(PAGE_PATHS.home, { isSetupPending: true }))).toEqual({ kind: 'redirect', path: PAGE_PATHS.setup })
    expect(decideAccess(buildRequest(PAGE_PATHS.admin, { account: ADMIN, isSetupPending: true }))).toEqual({ kind: 'redirect', path: PAGE_PATHS.setup })
    expect(decideAccess(buildRequest(PAGE_PATHS.setup, { isSetupPending: true }))).toEqual({ kind: 'allow' })
    expect(decideAccess(buildRequest(PAGE_PATHS.setup))).toEqual({ kind: 'redirect', path: PAGE_PATHS.home })
  })

  it('guests see public pages and get a 401 with "next" on private ones', () => {
    expect(decideAccess(buildRequest(PAGE_PATHS.home))).toEqual({ kind: 'allow' })
    expect(decideAccess(buildRequest(PAGE_PATHS.signIn))).toEqual({ kind: 'allow' })
    expect(decideAccess(buildRequest(PAGE_PATHS.explore))).toEqual({ kind: 'deny', reason: 'guest', next: PAGE_PATHS.explore })
  })

  it('members are sent from the sign-in page to their own list and kept out of the admin panel', () => {
    expect(decideAccess(buildRequest(PAGE_PATHS.signIn, { account: MEMBER }))).toEqual({ kind: 'redirect', path: `/members/${MEMBER.publicId}` })
    expect(decideAccess(buildRequest(PAGE_PATHS.adminUsers, { account: MEMBER }))).toEqual({ kind: 'deny', reason: 'role', next: null })
  })

  it('the admin only sees its panel unless acting as a member', () => {
    expect(decideAccess(buildRequest(PAGE_PATHS.home, { account: ADMIN }))).toEqual({ kind: 'redirect', path: PAGE_PATHS.admin })
    expect(decideAccess(buildRequest(PAGE_PATHS.explore, { account: ADMIN }))).toEqual({ kind: 'deny', reason: 'role', next: null })
    expect(decideAccess(buildRequest(PAGE_PATHS.explore, { account: ADMIN, isImpersonating: true }))).toEqual({ kind: 'allow' })
  })

  it('a required password change and maintenance come first for members', () => {
    expect(decideAccess(buildRequest(PAGE_PATHS.explore, { account: { ...MEMBER, mustChangePassword: true } }))).toEqual({ kind: 'redirect', path: PAGE_PATHS.newPassword })
    expect(decideAccess(buildRequest(PAGE_PATHS.explore, { account: MEMBER, isMaintenance: true }))).toEqual({ kind: 'redirect', path: `${PAGE_PATHS.maintenance}?next=${encodeURIComponent(PAGE_PATHS.explore)}` })
  })

  it('e-mailed link pages open with or without a session', () => {
    expect(decideAccess(buildRequest(PAGE_PATHS.resetPassword))).toEqual({ kind: 'allow' })
    expect(decideAccess(buildRequest(PAGE_PATHS.confirmEmailChange, { account: MEMBER }))).toEqual({ kind: 'allow' })
  })
})

describe('redirects', () => {
  it('only follows internal paths (no open redirects)', () => {
    expect(sanitizeRedirect('/explore?q=tren', '/')).toBe('/explore?q=tren')
    expect(sanitizeRedirect('https://evil.example', '/')).toBe('/')
    expect(sanitizeRedirect('//evil.example/x', '/')).toBe('/')
    expect(sanitizeRedirect('/\\evil.example', '/')).toBe('/')
    expect(sanitizeRedirect(42, '/fallback')).toBe('/fallback')
  })

  it('builds the sign-in path with the page to come back to', () => {
    expect(buildSignInPath('/explore?q=a b')).toBe('/auth?next=%2Fexplore%3Fq%3Da%20b')
    expect(buildSignInPath(null)).toBe('/auth')
  })
})
