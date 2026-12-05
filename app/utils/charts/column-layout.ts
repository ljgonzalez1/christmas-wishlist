import { TUNING } from '#shared/config/tuning'
/** Geometry of the grouped-columns chart, in viewBox units. */
export const CHART_WIDTH = TUNING.appUtilsChartsColumnLayout.CHART_WIDTH
export const CHART_HEIGHT = TUNING.appUtilsChartsColumnLayout.CHART_HEIGHT
export const CHART_PADDING = { left: 8, right: 8, top: 12, bottom: 28 }
export const BAR_GAP = TUNING.appUtilsChartsColumnLayout.BAR_GAP
const MAX_BAR_WIDTH = TUNING.appUtilsChartsColumnLayout.MAX_BAR_WIDTH
const BAR_SHARE_OF_STEP = TUNING.appUtilsChartsColumnLayout.BAR_SHARE_OF_STEP
const CORNER_RADIUS = TUNING.appUtilsChartsColumnLayout.CORNER_RADIUS

export const PLOT_HEIGHT = CHART_HEIGHT - CHART_PADDING.top - CHART_PADDING.bottom
export const BASELINE_Y = CHART_HEIGHT - CHART_PADDING.bottom

export interface ColumnLayout {
  /** Width of each group (month) */
  step: number
  barWidth: number
  maxValue: number
}

export function computeColumnLayout(groupCount: number, seriesCount: number, maxValue: number): ColumnLayout {
  const step = (CHART_WIDTH - CHART_PADDING.left - CHART_PADDING.right) / Math.max(1, groupCount)
  return { step, barWidth: Math.min(MAX_BAR_WIDTH, (step * BAR_SHARE_OF_STEP) / Math.max(1, seriesCount)), maxValue: Math.max(1, maxValue) }
}

export function computeValueY(value: number, layout: ColumnLayout): number {
  return CHART_PADDING.top + PLOT_HEIGHT * (1 - value / layout.maxValue)
}

/** Left edge of a bar inside its group (the bars of a group are centred). */
export function computeBarLeft(groupIndex: number, seriesIndex: number, seriesCount: number, layout: ColumnLayout): number {
  const groupLeft = CHART_PADDING.left + groupIndex * layout.step
  const barsWidth = layout.barWidth * seriesCount + BAR_GAP * (seriesCount - 1)
  return groupLeft + (layout.step - barsWidth) / 2 + seriesIndex * (layout.barWidth + BAR_GAP)
}

/** A column with rounded top corners, anchored to the baseline. */
export function buildColumnPath(left: number, top: number, width: number): string {
  const height = Math.max(0, BASELINE_Y - top)
  const radius = Math.min(CORNER_RADIUS, width / 2, height)
  const right = left + width
  return `M${left},${BASELINE_Y}V${top + radius}Q${left},${top} ${left + radius},${top}H${right - radius}Q${right},${top} ${right},${top + radius}V${BASELINE_Y}Z`
}
