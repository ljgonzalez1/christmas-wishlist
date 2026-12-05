import { DEFAULT_LOCALE, isLanguage, LANGUAGE_DEFAULT_LOCALES, LOCALE_CODES, type LocaleCode } from './locale-codes'

function convertToLocaleTag(code: LocaleCode): string {
  return code.replace('_', '-').toLowerCase()
}

function findLocaleForTag(tag: string): LocaleCode | null {
  const exact = LOCALE_CODES.find(code => convertToLocaleTag(code) === tag)
  if (exact) return exact
  const language = tag.split('-')[0]
  return isLanguage(language) ? LANGUAGE_DEFAULT_LOCALES[language] : null
}

/** Best supported locale for a list of preferences (Accept-Language or navigator.languages). */
export function negotiateLocale(preferences: readonly string[], fallback: LocaleCode = DEFAULT_LOCALE): LocaleCode {
  for (const preference of preferences) {
    const tag = preference.trim().replace('_', '-').toLowerCase()
    const locale = tag ? findLocaleForTag(tag) : null
    if (locale) return locale
  }
  return fallback
}

interface WeightedTag {
  tag: string
  weight: number
}

function parseWeightedTag(part: string): WeightedTag {
  const [tag, ...parameters] = part.trim().split(';')
  const qualityParameter = parameters.find(parameter => parameter.trim().startsWith('q='))
  const weight = Number(qualityParameter?.split('=')[1] ?? 1)
  return { tag: (tag ?? '').trim(), weight: Number.isFinite(weight) ? weight : 0 }
}

/** Language tags of an Accept-Language header, best first (honours q= weights). */
export function parseAcceptLanguage(header: string | null | undefined): string[] {
  if (!header) return []
  return header.split(',').slice(0, 20)
    .map(parseWeightedTag)
    .filter(entry => /^[A-Za-z]{1,8}(-[A-Za-z0-9]{1,8})*$/.test(entry.tag))
    .sort((left, right) => right.weight - left.weight)
    .map(entry => entry.tag)
}
