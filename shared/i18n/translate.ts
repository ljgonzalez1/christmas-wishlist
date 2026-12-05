import { BASE_DICTIONARIES, findMessage, REGIONAL_OVERRIDES } from './dictionaries'
import { DEFAULT_LOCALE, isLocaleCode, type LocaleCode } from './locale-codes'
import { getLanguage } from './locale-profiles'
import type { MessageKey, MessageParams } from './message-types'

/** Fills {param} placeholders and picks "singular|plural" according to params.count. */
export function interpolateMessage(template: string, params?: MessageParams): string {
  const [singular, plural] = template.split('|')
  const text = template.includes('|') && Number(params?.count) !== 1 ? (plural ?? singular!) : singular!
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
    const value = params[name]
    return value === null || value === undefined ? placeholder : String(value)
  })
}

/** Regional text, else the language's text, else the default language's; the key itself as a last resort. */
export function translate(locale: LocaleCode, key: MessageKey, params?: MessageParams): string {
  const text = findMessage(REGIONAL_OVERRIDES[locale], key)
    ?? findMessage(BASE_DICTIONARIES[getLanguage(locale)], key)
    ?? findMessage(BASE_DICTIONARIES[getLanguage(DEFAULT_LOCALE)], key)
  return text === undefined ? key : interpolateMessage(text, params)
}

export type Translator = (key: MessageKey, params?: MessageParams) => string

export function createTranslator(locale: LocaleCode | string | null | undefined): Translator {
  const resolvedLocale = isLocaleCode(locale) ? locale : DEFAULT_LOCALE
  return (key, params) => translate(resolvedLocale, key, params)
}
