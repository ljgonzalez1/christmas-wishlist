/** A row (person, category, month) with one value per series. */
export interface ChartSeriesRow {
  key: string
  label: string
  values: number[]
}

/** One stage of a progress bar (planned → bought → wrapped → delivered). */
export interface ChartStage {
  key: string
  label: string
  value: number
}

export type ValueFormatter = (value: number) => string

/** Validated categorical order: slot 1 blue, slot 2 orange (separate light and dark steps in CSS). */
export const SERIES_COLORS: readonly string[] = ['var(--viz-1)', 'var(--viz-2)']
/** Ordered single-hue ramp: lighter = earlier stage. */
export const STAGE_COLORS: readonly string[] = ['var(--viz-seq-1)', 'var(--viz-seq-2)', 'var(--viz-seq-3)', 'var(--viz-seq-4)']

export function sumValues(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

export function selectSeriesColor(seriesIndex: number): string {
  return SERIES_COLORS[seriesIndex] ?? SERIES_COLORS[0]!
}
