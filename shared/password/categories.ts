/** Strength scale: 0–100 split linearly into 7 categories. */
export const STRENGTH_CATEGORIES = ['extremely_weak', 'very_weak', 'low', 'medium', 'strong', 'very_strong', 'extremely_strong'] as const
export type StrengthCategory = typeof STRENGTH_CATEGORIES[number]
const CATEGORY_WIDTH = 100 / STRENGTH_CATEGORIES.length

/** Bar colours from red to green (the label always carries the meaning too). */
export const STRENGTH_COLORS: Record<StrengthCategory, string> = {
  extremely_weak: '#b3122e',
  very_weak: '#d9480f',
  low: '#e8890c',
  medium: '#d4a20b',
  strong: '#7cab1e',
  very_strong: '#2f9e44',
  extremely_strong: '#0f7a5a',
}

export function isStrengthCategory(value: unknown): value is StrengthCategory {
  return typeof value === 'string' && (STRENGTH_CATEGORIES as readonly string[]).includes(value)
}

export function getCategoryRank(category: StrengthCategory): number {
  return STRENGTH_CATEGORIES.indexOf(category)
}

/** [0, 14.29) → extremely_weak … [85.71, 100] → extremely_strong. */
export function classifyStrength(score: number): StrengthCategory {
  const bounded = Math.min(100, Math.max(0, Number.isFinite(score) ? score : 0))
  return STRENGTH_CATEGORIES[Math.min(STRENGTH_CATEGORIES.length - 1, Math.floor(bounded / CATEGORY_WIDTH))]!
}

export interface ScoreRange {
  from: number
  to: number
}

export function getCategoryRange(category: StrengthCategory): ScoreRange {
  const rank = getCategoryRank(category)
  return { from: Math.round(rank * CATEGORY_WIDTH * 100) / 100, to: Math.round((rank + 1) * CATEGORY_WIDTH * 100) / 100 }
}
