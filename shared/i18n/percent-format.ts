import type { LocaleCode } from './locale-codes'
import { getLocaleProfile } from './locale-profiles'

const BASIS_POINTS_PER_PERCENT = 100

/** 3333 → "33,33 %" (es) / "33.33 %" (en); whole percentages without decimals; null → "—". */
export function formatBasisPoints(basisPoints: number | null | undefined, locale: LocaleCode): string {
  if (basisPoints === null || basisPoints === undefined) return '—'
  const decimals = basisPoints % BASIS_POINTS_PER_PERCENT === 0 ? 0 : (basisPoints % 10 === 0 ? 1 : 2)
  const text = (basisPoints / BASIS_POINTS_PER_PERCENT).toFixed(decimals)
  return `${text.replace('.', getLocaleProfile(locale).decimalSeparator)} %`
}
