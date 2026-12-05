import type { Gift } from '#shared/contracts/gift'
import { isApiError } from '~/services/api/api-error'
import type { ReservationCreateRequest } from '~/services/family/reservation-service'
import { useConfirmDialog } from './confirm-dialog'
import { useGiftDetailDialog, useGiftListVersion } from './gift-dialogs'
import { useI18n } from './i18n'
import { useGiftService, usePledgeService, useReservationService } from './services'
import { useToast } from './toast'

const CONFLICT_STATUS = 409

/**
 * Common gift commands with their confirmations and messages. On success every gift view reloads (they watch
 * the gift list version); on failure the reason is shown and, after a conflict, the views reload too.
 */
export function useGiftActions() {
  const giftService = useGiftService()
  const reservationService = useReservationService()
  const pledgeService = usePledgeService()
  const toast = useToast()
  const { requestConfirmation } = useConfirmDialog()
  const { closeGiftDetail } = useGiftDetailDialog()
  const { invalidateGiftLists } = useGiftListVersion()
  const { translate, describeGiftName } = useI18n()

  /** Runs the request, announces the outcome and refreshes the views. */
  async function runGiftCommand(request: () => Promise<unknown>, successMessage: string, afterSuccess?: () => void): Promise<void> {
    try {
      await request()
      afterSuccess?.()
      toast.showSuccess(successMessage)
      invalidateGiftLists()
    }
    catch (error) {
      // A rule about the request itself (units, amount) says more than "check the form"
      const detail = isApiError(error) ? Object.values(error.fieldErrors)[0] : undefined
      toast.showError(detail ?? (isApiError(error) ? error.message : translate('common.unknownError')))
      if (isApiError(error) && error.status === CONFLICT_STATUS) invalidateGiftLists()
    }
  }

  /** Some or all free units of an item, or a gift card for the chosen amount (the server confirms every one). */
  async function reserveGift(gift: Gift, request: ReservationCreateRequest = {}): Promise<void> {
    const many = request.quantity !== undefined && request.quantity > 1
    const isConfirmed = await requestConfirmation({
      title: translate('gift.reserveConfirmTitle'),
      message: many
        ? translate('gift.reserveUnitsConfirmMsg', { gift: describeGiftName(gift), owner: gift.ownerName, count: request.quantity ?? 1 })
        : translate('gift.reserveConfirmMsg', { gift: describeGiftName(gift), owner: gift.ownerName }),
      confirmLabel: translate('gift.reserve'),
    })
    if (isConfirmed) await runGiftCommand(() => reservationService.reserveGift(gift.id, request), translate('gift.reserved'))
  }

  /** Everything the viewer holds (closing the detail) or only some units (it stays open). */
  async function releaseGift(gift: Gift, quantity?: number): Promise<void> {
    const isPartial = quantity !== undefined && quantity < (gift.reservation?.quantity ?? 0)
    const isConfirmed = await requestConfirmation({
      title: translate('gift.releaseConfirmTitle'),
      message: isPartial ? translate('gift.releaseUnitsConfirmMsg', { count: quantity }) : translate('gift.releaseConfirmMsg'),
      confirmLabel: translate('gift.release'), isDanger: true,
    })
    if (!isConfirmed) return
    const message = isPartial ? translate('api.releasedSome') : translate('gift.released')
    await runGiftCommand(() => reservationService.releaseGift(gift.id, isPartial ? quantity : undefined), message, isPartial ? undefined : closeGiftDetail)
  }

  /** Gives or changes the viewer's own amount; nobody else's changes. */
  async function submitPledge(gift: Gift, amount: number, note: string): Promise<void> {
    const successMessage = gift.money?.myPledge ? translate('giftDetail.pledgeChanged') : translate('giftDetail.pledged')
    await runGiftCommand(() => pledgeService.savePledge(gift.id, { amount, note: note || null }), successMessage)
  }

  async function releasePledge(gift: Gift): Promise<void> {
    const isConfirmed = await requestConfirmation({
      title: translate('giftDetail.unpledgeTitle'), message: translate('giftDetail.unpledgeMessage'), confirmLabel: translate('giftDetail.unpledge'), isDanger: true,
    })
    if (isConfirmed) await runGiftCommand(() => pledgeService.releasePledge(gift.id), translate('giftDetail.unpledged'))
  }

  async function deleteGift(gift: Gift): Promise<void> {
    const isConfirmed = await requestConfirmation({
      title: translate('gift.deleteConfirmTitle'), message: translate('gift.deleteConfirmMsg', { gift: describeGiftName(gift) }), confirmLabel: translate('common.delete'), isDanger: true,
    })
    if (isConfirmed) await runGiftCommand(() => giftService.deleteGift(gift.id), translate('gift.deleted'), closeGiftDetail)
  }

  async function markGiftReceived(gift: Gift, isReceived: boolean): Promise<void> {
    const message = translate(isReceived ? 'gift.markedReceived' : 'gift.unmarkedReceived')
    await runGiftCommand(() => giftService.updateGift(gift.id, { received: isReceived }), message)
  }

  return { reserveGift, releaseGift, submitPledge, releasePledge, deleteGift, markGiftReceived }
}
