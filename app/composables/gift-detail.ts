import type { Gift } from '#shared/contracts/gift'
import type { ReservationStatus } from '#shared/constants/statuses'
import { isApiError } from '~/services/api/api-error'
import { readFailureMessage } from '~/utils/failure-message'
import { useCategories } from './categories'
import { isReadOnlyConnection, useConnectionState } from './connectivity'
import { useGiftDetailDialog, useGiftListVersion } from './gift-dialogs'
import { useI18n } from './i18n'
import { useGiftService, useReservationService } from './services'
import { useToast } from './toast'

/**
 * The gift shown in the detail dialog. It reloads quietly whenever a change was made anywhere (the gift list
 * version), so commands never have to hand back the updated gift.
 */
export function useGiftDetail() {
  const { dialog, closeGiftDetail } = useGiftDetailDialog()
  const { version, invalidateGiftLists } = useGiftListVersion()
  const giftService = useGiftService()
  const reservationService = useReservationService()
  const { loadCategories } = useCategories()
  const toast = useToast()
  const { translate } = useI18n()
  const connection = useConnectionState()
  const gift = ref<Gift | null>(null)
  const isLoading = ref(false)
  const loadError = ref('')
  /** The version bumped by our own update: no reload needed for it */
  let ownVersion = -1

  async function loadGift(giftId: string, isQuiet: boolean): Promise<void> {
    if (!isQuiet) {
      isLoading.value = true
      gift.value = null
    }
    loadError.value = ''
    try {
      gift.value = await giftService.fetchGift(giftId)
      void loadCategories().catch(() => undefined)
    }
    catch (error) {
      // Offline or in maintenance (also before the page noticed it): the copy the card showed, read-only
      const preview = dialog.value.preview
      const isUnreachable = isReadOnlyConnection(connection.value) || (isApiError(error) && error.isUnreachable())
      if (preview?.id === giftId && isUnreachable) gift.value = preview
      else loadError.value = readFailureMessage(error, translate('common.unknownError'))
    }
    finally {
      isLoading.value = false
    }
  }

  /** The newest copy after a change made inside the dialog (split, reveal, tracking). */
  function showUpdatedGift(updated: Gift): void {
    gift.value = updated
    invalidateGiftLists()
    ownVersion = version.value
  }

  /** `paidAmount`: what the giver really paid (null clears it, undefined leaves it as it is) */
  async function saveTracking(status: ReservationStatus | null, note: string, paidAmount?: number | null): Promise<void> {
    const current = gift.value
    if (!current) return
    try {
      showUpdatedGift(await reservationService.updateReservation(current.id, { ...(status ? { status } : {}), note, ...(paidAmount !== undefined ? { paidAmount } : {}) }))
      toast.showSuccess(translate('giftDetail.trackingSaved'))
    }
    catch (error) {
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
  }

  watch(() => [dialog.value.isOpen, dialog.value.giftId] as const, ([isOpen, giftId]) => {
    if (isOpen && giftId) void loadGift(giftId, false)
  })
  watch(version, (current) => {
    const giftId = dialog.value.giftId
    if (current === ownVersion) return
    if (dialog.value.isOpen && giftId && gift.value?.id === giftId) void loadGift(giftId, true)
  })

  return { dialog, gift, isLoading, loadError, closeGiftDetail, showUpdatedGift, saveTracking }
}
