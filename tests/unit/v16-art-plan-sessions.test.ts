import { describe, expect, it } from 'vitest'
import type { ArtJob } from '../../server/modules/card-art/art-repository'
import { describeBrandFingerprint, hasBrandLook, isBrandAllowed, pickRetryDelay, shouldReadBrand, UNREACHABLE_RETRY_SECONDS } from '../../server/modules/card-art/art-plan'
import { CLOSING_GRACE_SECONDS, IDLE_SECONDS, isRenewalDue, isSessionAbandoned } from '../../server/modules/auth/session-lifetime'
import { listInstallSteps } from '../../app/utils/pwa/install-steps'

const JOB: ArtJob = {
  giftId: '00000000-0000-4000-8000-000000000001', ownerId: '00000000-0000-4000-8000-000000000002', kind: 'giftcard', url: 'https://www.paris.cl/',
  photoId: 'abcdefghijklmnop', queueRound: 1, attempts: 0, brandUrl: null, brandOutcome: null, brand: null, brandLogo: null, drawnFrom: null,
}
const ON = { cardBranding: true, linkMode: 'required' as const }

describe('what the background job draws', () => {
  it('reads a company only for gift cards with a link, while the admin allows it', () => {
    expect(isBrandAllowed(JOB, ON)).toBe(true)
    expect(isBrandAllowed({ ...JOB, kind: 'money' }, ON)).toBe(false)
    expect(isBrandAllowed({ ...JOB, url: null }, ON)).toBe(false)
    expect(isBrandAllowed(JOB, { ...ON, cardBranding: false })).toBe(false)
    expect(isBrandAllowed(JOB, { ...ON, linkMode: 'off' })).toBe(false)
  })

  it('reads a site once per link, again when the link changed or it did not answer', () => {
    expect(shouldReadBrand(JOB, ON)).toBe(true)
    const read = { ...JOB, brandUrl: JOB.url, brandOutcome: 'found' as const, brand: { name: 'Paris', palette: [], baseColor: '#00a1e0' } }
    expect(shouldReadBrand(read, ON)).toBe(false)
    expect(shouldReadBrand({ ...read, url: 'https://www.ripley.cl/' }, ON)).toBe(true)
    expect(shouldReadBrand({ ...read, brandOutcome: 'unreachable' }, ON)).toBe(true)
    expect(shouldReadBrand({ ...read, brandOutcome: 'blocked' }, ON)).toBe(false)
    // Turning the colors off again needs no visit: the generic card is drawn from what is kept
    expect(shouldReadBrand(read, { ...ON, cardBranding: false })).toBe(false)
  })

  it('draws a company card only when something was found', () => {
    expect(hasBrandLook({ outcome: 'found', brand: { name: 'Paris', palette: [], baseColor: null }, logo: null })).toBe(true)
    expect(hasBrandLook({ outcome: 'found', brand: { name: null, palette: ['#ff0000'], baseColor: null }, logo: null })).toBe(false)
    expect(hasBrandLook({ outcome: 'blocked', brand: { name: 'Paris', palette: [], baseColor: null }, logo: null })).toBe(false)
  })

  it('fingerprints what a card is drawn from, so an unchanged card is never drawn twice', () => {
    const brand = { name: 'Paris', palette: ['#00a1e0'], baseColor: '#00a1e0' }
    const first = describeBrandFingerprint('aaaaaaaaaaaaaaaa', 'bbbbbbbbbbbbbbbb', brand, Buffer.from('logo'))
    expect(first).toMatch(/^brand:[0-9a-f]{32}$/)
    expect(describeBrandFingerprint('aaaaaaaaaaaaaaaa', 'bbbbbbbbbbbbbbbb', brand, Buffer.from('logo'))).toBe(first)
    expect(describeBrandFingerprint('aaaaaaaaaaaaaaaa', 'bbbbbbbbbbbbbbbb', { ...brand, name: 'París' }, Buffer.from('logo'))).not.toBe(first)
  })

  it('gives up visiting a silent site after a few tries', () => {
    expect(pickRetryDelay(UNREACHABLE_RETRY_SECONDS, 0)).toBe(15 * 60)
    expect(pickRetryDelay(UNREACHABLE_RETRY_SECONDS, UNREACHABLE_RETRY_SECONDS.length)).toBeNull()
  })
})

describe('how long a session lasts', () => {
  const now = Date.parse('2026-12-01T12:00:00Z')
  const fresh = { remember: false, closingAt: null, lastSeenAt: new Date(now - 60_000) }

  it('ends a session without "keep me signed in" once its last page closed, after the grace period', () => {
    expect(isSessionAbandoned(fresh, now)).toBe(false)
    expect(isSessionAbandoned({ ...fresh, closingAt: new Date(now - 10_000) }, now)).toBe(false)
    expect(isSessionAbandoned({ ...fresh, closingAt: new Date(now - (CLOSING_GRACE_SECONDS + 5) * 1000) }, now)).toBe(true)
  })

  it('ends it too when no open page kept it alive', () => {
    expect(isSessionAbandoned({ ...fresh, lastSeenAt: new Date(now - (IDLE_SECONDS + 60) * 1000) }, now)).toBe(true)
  })

  it('never ends a remembered session that way, and renews it past half its period', () => {
    expect(isSessionAbandoned({ remember: true, closingAt: new Date(now - 3_600_000), lastSeenAt: new Date(now - 86_400_000) }, now)).toBe(false)
    expect(isRenewalDue(new Date(now + 2.5 * 86_400_000), 3, now)).toBe(false)
    expect(isRenewalDue(new Date(now + 1 * 86_400_000), 3, now)).toBe(true)
  })
})

describe('installing on iPhone and iPad', () => {
  it('says it is Safari only, in short steps', () => {
    const device = { platform: 'ios' as const, browser: 'safari' as const, isStandalone: false }
    const steps = listInstallSteps('ios', device as never)
    expect(steps[0]).toBe('install.iosSafariOnly')
    expect(steps.length).toBeGreaterThanOrEqual(3)
    expect(listInstallSteps('ipados', device as never)).toContain('install.ipadosShare')
  })
})
