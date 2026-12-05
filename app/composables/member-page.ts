import { compareByOwnCommitment, isGiftCommitted, isGiftOpen } from '~/utils/gift-groups'
import type { Address } from '#shared/domain/address'
import { isPublicId } from '#shared/text/identifiers'
import { useCachedLoader } from './cached-data'
import { useGiftListVersion } from './gift-dialogs'
import { useI18n } from './i18n'
import { useMemberService } from './services'

/**
 * A member's list (or one's own): profile, gifting details and the gifts the viewer may see. Lists are addressed
 * by the person's random public id; usernames are private and never travel in URLs.
 */
export async function useMemberPage(publicId: string) {
  const memberService = useMemberService()
  const { translate } = useI18n()
  const { version } = useGiftListVersion()
  if (!isPublicId(publicId)) throw createError({ statusCode: 404, statusMessage: 'Not Found' })

  // Opened again in this tab: the last answer at once, brought up to date in the background
  const loader = useCachedLoader(`member-${publicId}`, () => memberService.fetchMemberPage(publicId))
  const request = useAsyncData(`member-${publicId}`, loader.load, { watch: [version] })
  loader.attach(request.data)
  const { data: page, error } = await request
  if (error.value) throw createError({ statusCode: error.value.statusCode === 404 ? 404 : 500, statusMessage: 'Member page unavailable', fatal: true })

  const gifts = computed(() => page.value?.gifts ?? [])
  const wishedGifts = computed(() => gifts.value.filter(gift => !gift.received))
  const receivedGifts = computed(() => gifts.value.filter(gift => gift.received))
  /** Free (or, on one's own list, not known to be claimed) on top; claimed ones apart at the bottom, the viewer's first */
  const availableGifts = computed(() => wishedGifts.value.filter(isGiftOpen))
  const claimedGifts = computed(() => wishedGifts.value.filter(isGiftCommitted).sort(compareByOwnCommitment))
  const wishedTotal = computed(() => wishedGifts.value.reduce((total, gift) => total + (gift.price ?? 0), 0))

  function describeAddress(address: Address | null): string {
    if (!address) return ''
    const parts = [address.line1, address.line2, address.district, address.city, address.region, address.postalCode, translate(`address.countries.${address.country}`)]
    return parts.filter(Boolean).join(', ')
  }

  return { page, receivedGifts, availableGifts, claimedGifts, wishedTotal, describeAddress }
}
