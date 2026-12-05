import type { ExtraGift } from '#shared/contracts/spending'
import type { ExtraGiftStatus } from '#shared/constants/statuses'
import { loadPageData } from '~/utils/page-data'
import { readFailureMessage } from '~/utils/failure-message'
import { useConfirmDialog } from './confirm-dialog'
import { useI18n } from './i18n'
import { useExtraGiftService } from './services'
import { useToast } from './toast'

export interface ExtraGiftEditor {
  isOpen: boolean
  extraGift: ExtraGift | null
}

/** Gifts for people outside the app: list, quick status change, edit dialog and deletion. */
export async function useExtraGiftList() {
  const extraGiftService = useExtraGiftService()
  const toast = useToast()
  const { requestConfirmation } = useConfirmDialog()
  const { translate } = useI18n()
  const { data: extraGifts, refresh: refreshExtraGifts } = await useAsyncData('extra-gifts', () => loadPageData(async () => (await extraGiftService.listExtraGifts()).items), { default: () => [] })
  const editor = reactive<ExtraGiftEditor>({ isOpen: false, extraGift: null })
  const extraGiftsTotal = computed(() => extraGifts.value.reduce((total, extraGift) => total + extraGift.price, 0))

  function openExtraGiftEditor(extraGift: ExtraGift | null): void {
    editor.extraGift = extraGift
    editor.isOpen = true
  }

  function closeExtraGiftEditor(): void {
    editor.isOpen = false
  }

  function showFailure(error: unknown): void {
    toast.showError(readFailureMessage(error, translate('common.unknownError')))
  }

  async function changeExtraGiftStatus(extraGift: ExtraGift, status: ExtraGiftStatus): Promise<void> {
    try {
      await extraGiftService.updateExtraGift(extraGift.id, { status })
      await refreshExtraGifts()
    }
    catch (error) {
      showFailure(error)
    }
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
      await refreshExtraGifts()
    }
    catch (error) {
      showFailure(error)
    }
  }

  return { extraGifts, extraGiftsTotal, editor, refreshExtraGifts, openExtraGiftEditor, closeExtraGiftEditor, changeExtraGiftStatus, deleteExtraGift }
}
