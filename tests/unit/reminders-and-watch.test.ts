import { describe, expect, it } from 'vitest'
import { DEFAULT_GIFT_REMINDERS, isStageDue, selectReminderStage } from '../../shared/domain/gift-reminders'
import { canOwnersSeeClaims } from '../../shared/domain/claim-privacy'
import { isValidUsername } from '../../shared/text/username'
import { giftReminderSettingsSchema } from '../../shared/validation/gift-reminders'
import { isWithinBudget } from '../../shared/domain/mail-budget'
import { listWatchedRoutes } from '../../server/modules/sentinel/sentinel-routes'
import { getSetupModeNetwork } from '../../server/modules/infrastructure/network-defaults'

const STAGES = DEFAULT_GIFT_REMINDERS.stages
const HOUR_MS = 3_600_000

describe('reminder stages', () => {
  it('the closest started stage applies until the next one starts', () => {
    expect(selectReminderStage(STAGES, 30)).toBeNull()
    expect(selectReminderStage(STAGES, 25)?.id).toBe('d25')
    expect(selectReminderStage(STAGES, 21)?.id).toBe('d25')
    expect(selectReminderStage(STAGES, 20)?.id).toBe('d20')
    expect(selectReminderStage(STAGES, 6)?.id).toBe('d7')
    expect(selectReminderStage(STAGES, 0)?.id).toBe('d5')
  })

  it('a personal maximum cancels the stages asking for that many or more (max 5 with 3 options → only "at least 4")', () => {
    const dueIds = STAGES.filter(stage => isStageDue(stage, 3, 5)).map(stage => stage.id)
    expect(dueIds).toEqual(['d5'])
  })

  it('a stage only speaks to lists shorter than its minimum', () => {
    const stage = selectReminderStage(STAGES, 7)!
    expect(isStageDue(stage, 4, null)).toBe(true)
    expect(isStageDue(stage, 5, null)).toBe(false)
  })

  it('the 25-day minimum stays hidden from members, and the defaults validate', () => {
    expect(selectReminderStage(STAGES, 25)?.isMinimumShown).toBe(false)
    expect(giftReminderSettingsSchema.safeParse(DEFAULT_GIFT_REMINDERS).success).toBe(true)
    const sameDays = { enabled: true, stages: [STAGES[0]!, { ...STAGES[1]!, daysBefore: STAGES[0]!.daysBefore }] }
    expect(giftReminderSettingsSchema.safeParse(sameDays).success).toBe(false)
  })
})

describe('claim privacy and usernames', () => {
  it('owners see claims only when the admin allows it (seeing givers implies it)', () => {
    expect(canOwnersSeeClaims({ ownersSeeClaims: false, ownersSeeGivers: false, allowGiverReveal: true, showClaimedSection: true })).toBe(false)
    expect(canOwnersSeeClaims({ ownersSeeClaims: false, ownersSeeGivers: true, allowGiverReveal: false, showClaimedSection: false })).toBe(true)
  })

  it('usernames take digits and single separators between letters or digits', () => {
    for (const username of ['ana', 'fran2026', '7.gabi', 'tata.noel_admin2026', 'a-1']) expect(isValidUsername(username)).toBe(true)
    for (const username of ['ab', '_ana', 'ana_', 'an..a', 'Ana', 'ana@x']) expect(isValidUsername(username)).toBe(false)
  })
})

describe('outage watches', () => {
  it('each watch mails at most once an hour and 24 times a day', () => {
    const now = Date.UTC(2026, 11, 1, 12)
    expect(isWithinBudget([], now)).toBe(true)
    expect(isWithinBudget([now - 30 * 60_000], now)).toBe(false)
    expect(isWithinBudget([now - HOUR_MS], now)).toBe(true)
    const fullDay = Array.from({ length: 24 }, (_unused, index) => now - (index + 1) * HOUR_MS + 1)
    expect(isWithinBudget(fullDay, now)).toBe(false)
  })

  it('the sentinel tries the internal address and every concrete site and API address once', () => {
    const network = {
      ...getSetupModeNetwork(),
      frontendOrigins: ['https://regalos.example.com', 'https://navidad.example.net', 'https://*.example.org', 'http://192.168.1.50', '*'],
      apiEntries: ['/v17', 'https://api.example.net', 'http://app:3000/v17'],
    }
    const routes = listWatchedRoutes(network, 'http://app:3000')
    expect(routes.pages.map(route => route.baseUrl.origin)).toEqual([
      'http://app:3000', 'https://regalos.example.com', 'https://navidad.example.net', 'http://192.168.1.50',
    ])
    // Each API entry at its own liveness path; a path alone on every concrete site host; the internal one with the key
    expect(routes.api.map(route => route.probeUrl.href)).toEqual([
      'http://app:3000/_api/v1/health/live', 'https://regalos.example.com/v17/health/live', 'https://navidad.example.net/v17/health/live',
      'http://192.168.1.50/v17/health/live', 'https://api.example.net/health/live', 'http://app:3000/v17/health/live',
    ])
    expect(routes.pages[0]!.hostHeader).toBe('regalos.example.com')
  })
})
