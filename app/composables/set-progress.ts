import type { Gift } from '#shared/contracts/gift'
import { useI18n } from './i18n'

/** How far the viewer got with the elements of a combined gift they give (16.9.0): bought of the total, and the stage. */
export interface SetProgress {
  total: number
  bought: number
  delivered: number
}

export function summarizeSetProgress(elements: readonly Gift[]): SetProgress | null {
  const mine = elements.filter(element => element.reservation?.reservedByMe)
  if (!mine.length) return null
  const bought = mine.filter(element => element.reservation?.status !== 'reserved').length
  const delivered = mine.filter(element => element.reservation?.status === 'delivered').length
  return { total: mine.length, bought, delivered }
}

export function useSetProgress() {
  const { translate } = useI18n()

  /** "Comprado 2 de 4" (null when the viewer gives none of it). */
  function describeSetProgress(elements: readonly Gift[]): string | null {
    const progress = summarizeSetProgress(elements)
    if (!progress) return null
    if (progress.delivered === progress.total) return translate('sets.progressDelivered')
    if (progress.bought === progress.total) return translate('sets.progressBought')
    return translate('sets.progressSome', { done: progress.bought, count: progress.total })
  }

  return { describeSetProgress }
}
