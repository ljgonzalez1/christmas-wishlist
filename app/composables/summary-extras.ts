import type { ExtraGift } from '#shared/contracts/spending'
import { readFailureMessage } from '~/utils/failure-message'
import { refreshBudgetStatus } from './budget-status'
import { useConfirmDialog } from './confirm-dialog'
import type { ExtraGiftEditor } from './extra-gift-list'
import { useI18n } from './i18n'
import { useExtraGiftService } from './services'
import { useToast } from './toast'

/**
 * Extra gifts from the summary page (16.10.0): the same dialog and confirmation as in Reservations, on the list the
 * page already has; `onChanged` reloads it (and the budget, which counts them).
 */
export function useSummaryExtras(onChanged: () => Promise<unknown>) {
  const extraGiftService = useExtraGiftService()
  const toast = useToast()
  const { requestConfirmation } = useConfirmDialog()
  const { translate } = useI18n()
  const editor = reactive<ExtraGiftEditor>({ isOpen: false, extraGift: null })

  function openExtraGiftEditor(extraGift: ExtraGift | null): void {
    editor.extraGift = extraGift
    editor.isOpen = true
  }

  function closeExtraGiftEditor(): void {
    editor.isOpen = false
  }

  async function reloadAfterChange(): Promise<void> {
    await onChanged()
    void refreshBudgetStatus()
  }

  async function deleteExtraGift(extraGift: ExtraGift): Promise<void> {
    const isConfirmed = await requestConfirmation({
      title: translate('extras.deleteTitle'), message: translate('extras.deleteMsg', { gift: extraGift.name, recipient: extraGift.recipient }),
      confirmLabel: translate('common.delete'), isDanger: true,
    })
    if (!isConfirmed) return
    try {
      await extraGiftService.deleteExtraGift(extraGift.id)
      toast.showSuccess(translate('extras.deleted'))
      await reloadAfterChange()
    }
    catch (error) {
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
  }

  return { editor, openExtraGiftEditor, closeExtraGiftEditor, reloadAfterChange, deleteExtraGift }
}
