import type { Gift } from '#shared/contracts/gift'
import type { GivingRow } from '~/utils/gift-summary'
import { isApiError } from '~/services/api/api-error'
import { refreshBudgetStatus } from './budget-status'
import { useConfirmDialog } from './confirm-dialog'
import { useGiftActions } from './gift-actions'
import { useGiftDetailDialog, useGiftEditorDialog, useGiftGroupDialog, useGiftListVersion } from './gift-dialogs'
import { useI18n } from './i18n'
import { useGiftGroupService } from './services'
import { useToast } from './toast'

/**
 * What the summary page's buttons do (16.10.0), always through the same dialogs and confirmations as the rest of the
 * site: a wish opens, is edited (the admin's editing rules apply as usual) or deleted; a gift the member gives opens
 * its details, or stops being given (one gift, their own money, or a whole combined gift).
 */
export function useSummaryActions() {
  const giftActions = useGiftActions()
  const groupService = useGiftGroupService()
  const toast = useToast()
  const { requestConfirmation } = useConfirmDialog()
  const { translate } = useI18n()
  const { openGiftDetail } = useGiftDetailDialog()
  const { openGiftEditing } = useGiftEditorDialog()
  const { openGiftGroup } = useGiftGroupDialog()
  const { invalidateGiftLists } = useGiftListVersion()

  function openGift(gift: Gift): void {
    openGiftDetail(gift.id, gift)
  }

  function openGivingRow(row: GivingRow): void {
    if (row.group) openGiftGroup(row.group, row.gifts)
    else if (row.gifts[0]) openGift(row.gifts[0])
  }

  async function releaseCombinedGift(row: GivingRow): Promise<void> {
    if (!row.group) return
    const isConfirmed = await requestConfirmation({
      title: translate('gift.releaseConfirmTitle'), message: translate('sets.releaseMsg'), confirmLabel: translate('gift.release'), isDanger: true,
    })
    if (!isConfirmed) return
    try {
      await groupService.releaseGroup(row.group.id)
      toast.showSuccess(translate('gift.released'))
    }
    catch (error) {
      toast.showError(isApiError(error) ? Object.values(error.fieldErrors)[0] ?? error.message : translate('common.unknownError'))
    }
    finally {
      invalidateGiftLists()
    }
  }

  async function releaseGivingRow(row: GivingRow): Promise<void> {
    const gift = row.gifts[0]
    if (!gift) return
    if (row.release === 'set') await releaseCombinedGift(row)
    else if (row.release === 'pledge') await giftActions.releasePledge(gift)
    else if (row.release === 'gift') await giftActions.releaseGift(gift)
    else openGivingRow(row)
    void refreshBudgetStatus()
  }

  async function deleteWish(gift: Gift): Promise<void> {
    await giftActions.deleteGift(gift)
  }

  return { openGift, openGivingRow, editWish: (gift: Gift) => openGiftEditing(gift), deleteWish, releaseGivingRow }
}
