import type { Ref } from 'vue'
import type { Gift } from '#shared/contracts/gift'
import type { SetChoiceResult } from '#shared/domain/gift-set-choice'
import { isAmountElement, readElementRange } from '~/utils/gift-sets'

/**
 * 16.14.0: what a giver gives of a pack's money and gift cards: an amount for ONE unit of each one chosen (one card,
 * the money of one pack), inside its range. The pack can be given once every one of them has its amount.
 */
export function useGiftSetAmounts(elements: Ref<Gift[]>, result: Ref<SetChoiceResult>) {
  const amounts = ref<Record<string, number | null>>({})

  /** The money and gift cards the giver's choice includes. */
  const chosen = computed(() => {
    const current = result.value
    if (current.kind !== 'valid') return []
    const picked = new Set(current.items.map(item => item.giftId))
    return elements.value.filter(element => picked.has(element.id) && isAmountElement(element))
  })

  function isAmountValid(element: Gift): boolean {
    const amount = amounts.value[element.id]
    const range = readElementRange(element)
    return typeof amount === 'number' && amount >= range.min && amount <= range.max
  }

  const isComplete = computed(() => chosen.value.every(isAmountValid))

  function setAmount(giftId: string, amount: number | null): void {
    amounts.value = { ...amounts.value, [giftId]: amount }
  }

  function clearAmounts(): void {
    amounts.value = {}
  }

  /** What the claim sends: every chosen money or gift card with its amount for one unit. */
  function listClaimAmounts(): { giftId: string, amount: number }[] {
    return chosen.value.map(element => ({ giftId: element.id, amount: amounts.value[element.id] ?? 0 }))
  }

  return { amounts, chosen, isComplete, isAmountValid, setAmount, clearAmounts, listClaimAmounts }
}
