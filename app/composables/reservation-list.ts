import type { Gift } from '#shared/contracts/gift'
import type { ReservationStatus } from '#shared/constants/statuses'
import { computeOwnShare } from '#shared/domain/gift-share'
import { readFailureMessage } from '~/utils/failure-message'
import { useCachedLoader } from './cached-data'
import { useGiftListVersion } from './gift-dialogs'
import { useI18n } from './i18n'
import { useReservationService } from './services'
import { useToast } from './toast'

/** Gifts the member gives (reserved or shared) with the budget; rendered on the server. */
export async function useReservationList() {
  const reservationService = useReservationService()
  const toast = useToast()
  const { translate } = useI18n()
  const { version, invalidateGiftLists } = useGiftListVersion()
  const loader = useCachedLoader('reservations', () => reservationService.fetchReservations())
  const request = useAsyncData('reservations', loader.load, { watch: [version] })
  loader.attach(request.data)
  const { data: reservations, refresh: refreshReservations } = await request

  /** The reserver plus everyone who accepted to share the gift. */
  function countPeople(gift: Gift): number {
    const participants = gift.reservation?.participants ?? []
    return participants.filter(participant => participant.status === 'accepted').length + 1
  }

  async function changeReservationStatus(gift: Gift, status: ReservationStatus): Promise<void> {
    try {
      await reservationService.updateReservation(gift.id, { status })
      invalidateGiftLists()
    }
    catch (error) {
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
  }

  return { reservations, refreshReservations, computeViewerShare: computeOwnShare, countPeople, changeReservationStatus }
}
