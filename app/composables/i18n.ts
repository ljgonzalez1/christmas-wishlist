import type { Category } from '#shared/contracts/gift'
import type { GiftKind } from '#shared/constants/statuses'
import type { CurrencyCode } from '#shared/i18n/currencies'
import { formatDateLong, formatDateShort, formatDayMonth, type DateInput, formatDateTimeLong, formatDateTimeShort } from '#shared/i18n/date-format'
import { resolveDeferredMessage } from '#shared/i18n/deferred-messages'
import type { Language, LocaleCode } from '#shared/i18n/locale-codes'
import { getLanguage, getLocaleProfile } from '#shared/i18n/locale-profiles'
import type { MessageKey, MessageParams } from '#shared/i18n/message-types'
import { formatAmount, formatMoney } from '#shared/i18n/money-format'
import { formatBasisPoints } from '#shared/i18n/percent-format'
import { formatPhone } from '#shared/i18n/phone'
import { translate } from '#shared/i18n/translate'
import { useLocaleState, useTimeZone } from './locale-state'
import { useSiteSettings } from './site-settings'

/** What a price line needs: the item's price (per unit), or the range of money or a gift card */
export interface PricedGift {
  price: number | null
  money?: { min: number, max: number } | null
  giftCard?: { min: number, max: number } | null
}

/** What a name line needs: the name, and the kind for the placeholder ("Money", "Gift card") */
export interface NamedGift {
  name: string | null
  kind?: GiftKind
  /** A gift card's company or shop: an unnamed card goes by it (16.14.0) */
  store?: string | null
}

const UNTITLED: Record<GiftKind, MessageKey> = { item: 'gift.untitled', money: 'gift.untitledMoney', giftcard: 'gift.untitledGiftcard' }

/**
 * 16.14.0: amounts on screen never break inside the number ("$43" at the end of a line and "000" on the next) where
 * the thousands are grouped with a space (es-CL): those spaces become non-breaking. Inputs and the server's texts
 * (mails, exports) keep the plain space.
 */
function keepDigitsTogether(text: string): string {
  return text.replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00A0')
}

function describePrice(gift: PricedGift, locale: LocaleCode, currency: CurrencyCode, maximum: number): string {
  const range = gift.money ?? gift.giftCard
  // 16.14.0: "Sorpréndeme" asks from 0 up to the list's highest amount: whoever gives chooses
  if (range && range.min === 0 && range.max >= maximum) return translate(locale, 'giftDetail.anyAmount')
  if (range) return translate(locale, 'giftDetail.moneyRange', { min: formatMoney(range.min, currency, locale), max: formatMoney(range.max, currency, locale) })
  return gift.price === null ? translate(locale, 'gift.noPrice') : formatMoney(gift.price, currency, locale)
}

/**
 * Texts and regional formats for the active locale. Same dictionaries and formatters as the server (no Intl for
 * numbers), so server-rendered and browser text match byte for byte.
 */
export function useI18n() {
  const locale = useLocaleState()
  const timeZone = useTimeZone()
  const settings = useSiteSettings()
  const language = computed<Language>(() => getLanguage(locale.value))
  const currency = computed<CurrencyCode>(() => settings.value.currency)
  const localeProfile = computed(() => getLocaleProfile(locale.value))
  /** The structure fixed at installation: stores, sizes, phone and address fields follow it for everyone */
  const siteLocale = computed(() => settings.value.structureLocale)
  const siteLocaleProfile = computed(() => getLocaleProfile(siteLocale.value))
  const siteName = computed(() => settings.value.site.name[language.value] || translate(locale.value, 'meta.appName'))

  return {
    locale,
    language,
    currency,
    localeProfile,
    siteLocale,
    siteLocaleProfile,
    timeZone,
    siteName,
    translate: (key: MessageKey, params?: MessageParams): string => translate(locale.value, key, params),
    /** Messages from shared validation and the API ("key::{json}"); plain text comes back unchanged */
    translateMessage: (message: string): string => resolveDeferredMessage(locale.value, message),
    formatMoney: (minorUnits: number | null | undefined): string => keepDigitsTogether(formatMoney(minorUnits, currency.value, locale.value)),
    /** 16.11.1: an amount, or "between … and …" when the two ends differ (what wishes would cost) */
    formatMoneyRange: (range: { min: number, max: number }): string => keepDigitsTogether(range.min === range.max
      ? formatMoney(range.min, currency.value, locale.value)
      : translate(locale.value, 'giftDetail.moneyRange', { min: formatMoney(range.min, currency.value, locale.value), max: formatMoney(range.max, currency.value, locale.value) })),
    /** A gift's name, or its kind's placeholder when it has none ("Money", "Gift card"; the field may be hidden) */
    describeGiftName: (gift: NamedGift): string => gift.name
      || (gift.kind === 'giftcard' && gift.store?.trim() ? translate(locale.value, 'gift.untitledGiftcardOf', { store: gift.store.trim() }) : '')
      || translate(locale.value, UNTITLED[gift.kind ?? 'item']),
    /** A gift's price, the range of money or a gift card, or "no price" when it was saved without one */
    describeGiftPrice: (gift: PricedGift): string => keepDigitsTogether(describePrice(gift, locale.value, currency.value, settings.value.amountLimits.maximum)),
    formatAmount: (minorUnits: number | null | undefined): string => formatAmount(minorUnits, currency.value, locale.value),
    formatDate: (value: DateInput): string => formatDateLong(value, locale.value, timeZone.value),
    formatDateTime: (value: DateInput): string => formatDateTimeLong(value, locale.value, timeZone.value),
    formatShortDate: (value: DateInput): string => formatDateShort(value, locale.value, timeZone.value),
    formatShortDateTime: (value: DateInput): string => formatDateTimeShort(value, locale.value, timeZone.value),
    formatDayMonth: (day: number, month: number): string => formatDayMonth(day, month, locale.value),
    formatPhone: (e164: string | null | undefined): string => formatPhone(e164),
    /** A share in basis points as a percentage ("33,33 %") */
    formatShare: (basisPoints: number | null | undefined): string => formatBasisPoints(basisPoints, locale.value),
    getCategoryName: (category: Pick<Category, 'names'> | null | undefined): string => (category ? category.names[language.value] : ''),
  }
}
