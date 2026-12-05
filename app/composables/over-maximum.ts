import { useConfirmDialog } from './confirm-dialog'
import { useI18n } from './i18n'

/**
 * Money and gift cards: a giver may give MORE than the maximum asked (never less than the minimum). Above the
 * maximum they are asked to confirm first; true when the amount may go ahead.
 */
export function useOverMaximumConfirmation() {
  const { requestConfirmation } = useConfirmDialog()
  const { translate, formatMoney } = useI18n()

  async function confirmAmount(amount: number, maximum: number): Promise<boolean> {
    if (amount <= maximum) return true
    return await requestConfirmation({
      title: translate('giftDetail.overMaximumTitle'),
      message: translate('giftDetail.overMaximumMessage', { amount: formatMoney(amount), max: formatMoney(maximum) }),
      confirmLabel: translate('giftDetail.overMaximumConfirm', { amount: formatMoney(amount) }),
    })
  }

  return { confirmAmount }
}
