import type { Gift, ReservationsPage } from '#shared/contracts/gift'
import type { ExtraGift } from '#shared/contracts/spending'
import { computeOwnShare } from '#shared/domain/gift-share'
import { buildGivingRows, listOpenWishes, summarizeSeason } from '~/utils/gift-summary'
import { useCachedLoader } from './cached-data'
import { useGiftListVersion } from './gift-dialogs'
import { useExtraGiftService, useMemberService, useReservationService } from './services'
import { useSessionState } from './session-state'
import { useSiteSettings } from './site-settings'

/**
 * What the summary page and the home page's figures show (16.10.0): the member's own wishes (their own list, as
 * that page gets it: nothing about who gives what), what they give with the budget, and their extra gifts. Rendered
 * on the server; opened again in the tab it shows the last copy at once (cached-data.ts), and every gift change
 * elsewhere reloads it. `scope` keeps each page's copies apart ("summary", "home").
 */
export function useSummaryData(scope: string) {
  const memberService = useMemberService()
  const reservationService = useReservationService()
  const extraGiftService = useExtraGiftService()
  const session = useSessionState()
  const { version } = useGiftListVersion()
  const publicId = computed(() => session.value.user?.publicId ?? '')

  const ownLoader = useCachedLoader(`${scope}-own`, async () => (publicId.value ? (await memberService.fetchMemberPage(publicId.value)).gifts : []))
  const givingLoader = useCachedLoader(`${scope}-giving`, () => reservationService.fetchReservations())
  const extrasLoader = useCachedLoader(`${scope}-extras`, async () => (await extraGiftService.listExtraGifts()).items)
  const ownRequest = useAsyncData(`${scope}-own`, ownLoader.load, { default: (): Gift[] => [], watch: [version] })
  const givingRequest = useAsyncData(`${scope}-giving`, givingLoader.load, { default: (): ReservationsPage | null => null, watch: [version] })
  const extrasRequest = useAsyncData(`${scope}-extras`, extrasLoader.load, { default: (): ExtraGift[] => [], watch: [version] })
  ownLoader.attach(ownRequest.data)
  givingLoader.attach(givingRequest.data)
  extrasLoader.attach(extrasRequest.data)

  const wishes = computed(() => listOpenWishes(ownRequest.data.value))
  const givingRows = computed(() => buildGivingRows(givingRequest.data.value?.items ?? [], computeOwnShare))
  const budget = computed(() => givingRequest.data.value?.budget ?? null)
  const extras = computed(() => extrasRequest.data.value)
  const settings = useSiteSettings()
  const figures = computed(() => summarizeSeason(wishes.value, givingRows.value, extras.value, settings.value.amountLimits.maximum))
  const hasFailed = computed(() => !!(ownRequest.error.value || givingRequest.error.value || extrasRequest.error.value))
  const isLoaded = computed(() => givingRequest.data.value !== null)

  async function refreshEverything(): Promise<void> {
    await Promise.all([ownRequest.refresh(), givingRequest.refresh(), extrasRequest.refresh()])
  }

  return {
    wishes, givingRows, budget, extras, figures, hasFailed, isLoaded,
    refreshGiving: givingRequest.refresh, refreshExtras: extrasRequest.refresh, refreshEverything,
    /** For pages that wait for the data before showing (the summary page) */
    whenLoaded: Promise.all([ownRequest, givingRequest, extrasRequest]),
  }
}
