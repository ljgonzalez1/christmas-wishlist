import { describe, expect, it } from 'vitest'
import { BASE_DICTIONARIES, REGIONAL_OVERRIDES, findMessage } from '../../shared/i18n/dictionaries'
import { COUNTRY_CODES, LANGUAGE_DEFAULT_LOCALES, LANGUAGES, LOCALE_CODES } from '../../shared/i18n/locale-codes'
import { negotiateLocale, parseAcceptLanguage } from '../../shared/i18n/locale-negotiation'
import { LOCALE_PROFILES } from '../../shared/i18n/locale-profiles'
import { formatMoney } from '../../shared/i18n/money-format'
import { parseMoney } from '../../shared/i18n/money-parse'
import { formatDateShort, formatIsoDate } from '../../shared/i18n/date-format'
import { formatBasisPoints } from '../../shared/i18n/percent-format'
import { translate } from '../../shared/i18n/translate'
import { COUNTRY_LOCALES } from '../../shared/domain/address'
import { KNOWN_STORES } from '../../shared/constants/stores'

type DictionaryTree = { [key: string]: string | DictionaryTree }

function listKeys(tree: DictionaryTree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) => (typeof value === 'string' ? [prefix + key] : listKeys(value, `${prefix}${key}.`)))
}

function listPlaceholders(text: string | undefined): string[] {
  return [...(text ?? '').matchAll(/\{(\w+)\}/g)].map(match => match[1] ?? '').sort()
}

describe('locale registry', () => {
  it('supports exactly the five original locales and two languages', () => {
    expect([...LOCALE_CODES].sort()).toEqual(['en_GB', 'en_US', 'es_CL', 'es_ES', 'es_MX'])
    expect([...LANGUAGES]).toEqual(['es', 'en'])
  })

  it('every locale has a profile, a regional dictionary and a country with its stores', () => {
    for (const code of LOCALE_CODES) {
      expect(LOCALE_PROFILES[code].code).toBe(code)
      expect(REGIONAL_OVERRIDES[code]).toBeDefined()
      expect(KNOWN_STORES[LOCALE_PROFILES[code].country].length).toBeGreaterThan(0)
    }
    for (const country of COUNTRY_CODES) expect(LOCALE_PROFILES[COUNTRY_LOCALES[country]].country).toBe(country)
  })

  it('every language dictionary has exactly the same keys', () => {
    const spanishKeys = listKeys(BASE_DICTIONARIES.es as DictionaryTree).sort()
    expect(listKeys(BASE_DICTIONARIES.en as DictionaryTree).sort()).toEqual(spanishKeys)
  })

  it('regional dictionaries only override keys that exist, with the same placeholders', () => {
    for (const code of LOCALE_CODES) {
      const base = BASE_DICTIONARIES[LOCALE_PROFILES[code].language]
      for (const key of listKeys(REGIONAL_OVERRIDES[code] as DictionaryTree)) {
        const baseText = findMessage(base, key)
        expect(baseText).toBeDefined()
        expect(listPlaceholders(findMessage(REGIONAL_OVERRIDES[code], key))).toEqual(listPlaceholders(baseText))
      }
    }
  })

  it('every language uses the same placeholders for each key', () => {
    for (const key of listKeys(BASE_DICTIONARIES.es as DictionaryTree)) {
      const spanishPlaceholders = listPlaceholders(findMessage(BASE_DICTIONARIES.es, key))
      for (const language of LANGUAGES) expect(listPlaceholders(findMessage(BASE_DICTIONARIES[language], key)), `${language}: ${key}`).toEqual(spanishPlaceholders)
    }
  })
})

describe('negotiation and texts', () => {
  it('maps regions without their own locale to the language default', () => {
    expect(negotiateLocale(['es-PE'])).toBe(LANGUAGE_DEFAULT_LOCALES.es)
    expect(negotiateLocale(['en-AU'])).toBe('en_GB')
    expect(negotiateLocale(['es-MX', 'en-US'])).toBe('es_MX')
    expect(negotiateLocale(['fr-FR', 'de'], 'es_CL')).toBe('es_CL')
  })

  it('honours Accept-Language weights', () => {
    expect(parseAcceptLanguage('es;q=0.5, en-US;q=0.9')).toEqual(['en-US', 'es'])
  })

  it('uses the regional vocabulary and falls back to the base language', () => {
    expect(translate('es_MX', 'settings.shirt')).toBe('Talla de playera')
    expect(translate('es_ES', 'settings.shirt')).toBe('Talla de camiseta')
    expect(translate('es_CL', 'settings.shirt')).toBe('Talla polera')
    expect(translate('en_US', 'split.st.cancelled')).toBe('Canceled')
    expect(translate('en_GB', 'split.st.cancelled')).toBe('Cancelled')
    expect(translate('es_MX', 'nav.home')).toBe(translate('es_CL', 'nav.home'))
  })

  it('chooses singular or plural by count', () => {
    expect(translate('es_CL', 'password.rule.upper.count', { count: 1 })).toBe('Al menos 1 mayúscula')
    expect(translate('en_GB', 'password.rule.digit.count', { count: 3 })).toBe('At least 3 digits')
  })
})

describe('regional formats', () => {
  it('formats money without Intl (CLP has no decimals)', () => {
    expect(formatMoney(1234567, 'CLP', 'es_CL')).toBe('$1 234 567')
    expect(formatMoney(123450, 'EUR', 'es_ES')).toMatch(/^1\.234,50\s?€$/)
    expect(formatMoney(123450, 'USD', 'en_US')).toBe('$1,234.50')
    expect(formatMoney(-5000, 'CLP', 'es_CL')).toBe('-$5 000')
    expect(formatMoney(-123450, 'EUR', 'es_ES')).toMatch(/^-1\.234,50\s?€$/)
    expect(formatMoney(-0.4, 'CLP', 'es_CL')).toBe('$0')
  })

  it('parses what it formats', () => {
    expect(parseMoney('12 345', 'CLP', 'es_CL')).toBe(12345)
    expect(parseMoney('1.234,50', 'EUR', 'es_ES')).toBe(123450)
  })

  it('formats dates in the zone given (identical on server and browser)', () => {
    const instant = Date.UTC(2026, 11, 25, 2, 30)
    expect(formatIsoDate(instant, 'America/Santiago')).toBe('2026-12-24')
    expect(formatIsoDate(instant, 'Europe/Madrid')).toBe('2026-12-25')
    expect(formatDateShort(instant, 'en_US', 'America/New_York')).toBe('12/24/2026')
  })

  it('formats shares in basis points', () => {
    expect(formatBasisPoints(3333, 'es_CL')).toMatch(/^33,33\s?%$/)
    expect(formatBasisPoints(5000, 'en_GB')).toMatch(/^50\s?%$/)
  })
})
