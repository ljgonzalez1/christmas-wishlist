import { describe, expect, it } from 'vitest'
import { SYMBOL_CATALOG } from '../../shared/password/characters'
import { normalizePasswordPolicy, createDefaultPasswordPolicy } from '../../shared/password/policy'
import { passwordPolicySchema } from '../../shared/validation/password-policy'
import { sanitizeDeep } from '../../shared/text/deep-sanitize'
import { cleanRequestPayload } from '../../shared/text/payload-sanitizer'
import { describeGiftPresence, listMissingGiftFields, DEFAULT_GIFT_FIELD_MODES } from '../../shared/domain/gift-fields'
import { mergeLiveSettings } from '../../app/utils/live-settings'
import { FALLBACK_SETTINGS } from '../../app/composables/site-settings'

describe('allowed password symbols survive every cleaning layer', () => {
  it('keeps the whole catalog (space, < and > included) from the form to the database and back', () => {
    const base = createDefaultPasswordPolicy()
    const sent = cleanRequestPayload({ rules: { ...base.rules, allowedSymbols: SYMBOL_CATALOG } })
    const saved = passwordPolicySchema.parse(normalizePasswordPolicy(sent, base))
    const returned = sanitizeDeep({ policy: saved })
    expect(returned.policy.rules.allowedSymbols).toBe(SYMBOL_CATALOG)
  })

  it('still cleans free text in the same response', () => {
    expect(sanitizeDeep({ note: '  <b>hola</b>  ', allowedSymbols: ' <>' })).toEqual({ note: 'bhola/b', allowedSymbols: ' <>' })
  })
})

describe('password engines', () => {
  it('turns fast-password-entropy on and the zxcvbn engines off (snake_case ids stay as stored)', () => {
    const base = createDefaultPasswordPolicy()
    const stored = { strength: { ...base.strength, engines: { ...base.strength.engines, fast_entropy: { enabled: true, weight: 0.3 }, zxcvbn_core: { enabled: false, weight: 1 } } } }
    const policy = normalizePasswordPolicy(JSON.parse(JSON.stringify(stored)), base)
    expect(policy.strength.engines.fast_entropy).toEqual({ enabled: true, weight: 0.3 })
    expect(policy.strength.engines.zxcvbn_core.enabled).toBe(false)
  })
})

describe('gift link requirement', () => {
  const draft = { name: 'Bufanda', price: 1000, url: '', store: '', notes: null, variant: null, categoryId: null, kind: 'item' as const, amountMin: null }
  const buildLinkModes = (mode: 'off' | 'optional' | 'required') => ({ ...DEFAULT_GIFT_FIELD_MODES, item: { ...DEFAULT_GIFT_FIELD_MODES.item, link: mode } })
  it('is not asked when the admin makes it optional or hides it', () => {
    expect(listMissingGiftFields(buildLinkModes('optional'), 'item', describeGiftPresence(draft, false))).toEqual([])
    expect(listMissingGiftFields(buildLinkModes('off'), 'item', describeGiftPresence(draft, false))).toEqual([])
  })
  it('asks for the link or the shop when it is required', () => {
    expect(listMissingGiftFields(DEFAULT_GIFT_FIELD_MODES, 'item', describeGiftPresence(draft, false))).toEqual(['link'])
    expect(listMissingGiftFields(DEFAULT_GIFT_FIELD_MODES, 'item', describeGiftPresence({ ...draft, store: 'Falabella' }, false))).toEqual([])
  })
})

describe('live settings refresh', () => {
  it('takes what the admin may change while the page is open, never the regional settings', () => {
    const latest = {
      ...FALLBACK_SETTINGS, defaultLocale: 'es_CL' as const, timeZone: 'America/Santiago',
      giftFieldModes: { ...FALLBACK_SETTINGS.giftFieldModes, item: { ...FALLBACK_SETTINGS.giftFieldModes.item, link: 'off' as const } },
      quantityMode: 'off' as const, maintenance: true,
    }
    const merged = mergeLiveSettings(FALLBACK_SETTINGS, latest)
    expect(merged.giftFieldModes.item.link).toBe('off')
    expect(merged.quantityMode).toBe('off')
    expect(merged.maintenance).toBe(true)
    expect(merged.defaultLocale).toBe(FALLBACK_SETTINGS.defaultLocale)
    expect(merged.timeZone).toBe(FALLBACK_SETTINGS.timeZone)
  })
})
