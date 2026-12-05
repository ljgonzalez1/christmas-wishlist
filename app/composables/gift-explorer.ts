import { compareByOwnCommitment, isGiftCommitted, isGiftOpen } from '~/utils/gift-groups'
import { TUNING } from '#shared/config/tuning'
import { refDebounced } from '@vueuse/core'
import type { GiftSortOrder } from '#shared/validation/gift'
import { isPublicId } from '#shared/text/identifiers'
import { sanitizeText } from '#shared/text/sanitize-text'
import { describeGiftQuery } from '~/utils/gift-search-query'
import { useCachedLoader, useCachedQueryLoader } from './cached-data'
import { useCategories } from './categories'
import { useGiftListVersion } from './gift-dialogs'
import { useMemberService, useGiftService } from './services'
import { useSessionState } from './session-state'

export interface GiftFilters {
  search: string
  /** Public id of the person ('' = everybody) */
  owner: string
  categoryId: number | null
  maxPrice: number | null
  sort: GiftSortOrder
}

const SEARCH_MAX_LENGTH = TUNING.appComposablesGiftExplorer.SEARCH_MAX_LENGTH
const SEARCH_DEBOUNCE_MS = TUNING.appComposablesGiftExplorer.SEARCH_DEBOUNCE_MS

function readInitialSearch(queryValue: unknown): string {
  return typeof queryValue === 'string' ? sanitizeText(queryValue).slice(0, SEARCH_MAX_LENGTH) : ''
}

/**
 * The whole family's free gifts with filters (rendered on the server; `?q=` and `?owner=` preset them), most wanted
 * first. Opened again in this tab, the last answer shows at once and is brought up to date in the background.
 */
export async function useGiftExplorer() {
  const giftService = useGiftService()
  const memberService = useMemberService()
  const session = useSessionState()
  const { categories, loadCategories } = useCategories()
  const { version } = useGiftListVersion()
  const route = useRoute()
  const filters = reactive<GiftFilters>({ search: readInitialSearch(route.query.q), owner: isPublicId(route.query.owner) ? route.query.owner : '', categoryId: null, maxPrice: null, sort: 'priority' })
  const debouncedSearch = refDebounced(toRef(filters, 'search'), SEARCH_DEBOUNCE_MS)

  // Every Nuxt composable is called BEFORE the first await (a plain composable loses the Nuxt context after it:
  // NUXT_E1001 on the server), then all of them are awaited together.
  const categoriesLoaded = loadCategories().catch(() => undefined)
  const familyLoader = useCachedLoader('explore-family', async () => (await memberService.listFamily()).items)
  // 16.13.1: one query object gives both the request and its signature (the order is part of it now)
  const giftsLoader = useCachedQueryLoader('explore-gifts', () => {
    const query = describeGiftQuery(filters, debouncedSearch.value)
    return { signature: JSON.stringify(query), fetch: async () => (await giftService.searchGifts(query)).items }
  })
  const familyRequest = useAsyncData('explore-family', familyLoader.load, { default: () => [] })
  const giftsRequest = useAsyncData('explore-gifts', giftsLoader.load, { default: () => [], watch: [debouncedSearch, () => filters.owner, () => filters.categoryId, () => filters.maxPrice, () => filters.sort, version] })
  familyLoader.attach(familyRequest.data)
  giftsLoader.attach(giftsRequest.data)
  const [, { data: family }, { data: gifts, status }] = await Promise.all([categoriesLoaded, familyRequest, giftsRequest])

  const availableGifts = computed(() => gifts.value.filter(isGiftOpen))
  const claimedGifts = computed(() => gifts.value.filter(isGiftCommitted).sort(compareByOwnCommitment))
  const otherMembers = computed(() => family.value.filter(member => member.id !== session.value.user?.id))
  const isLoading = computed(() => status.value === 'pending' && gifts.value.length === 0)

  return { filters, categories, otherMembers, availableGifts, claimedGifts, isLoading }
}
