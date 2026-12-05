import type { GiftFilters } from '~/composables/gift-explorer'
import type { GiftSearch } from '~/services/family/gift-service'

/** The search Explore asks for, built in a fixed order: the same filters always give the same signature. */
export function describeGiftQuery(filters: GiftFilters, search: string): GiftSearch {
  return {
    scope: 'others',
    sort: filters.sort,
    search: search || null,
    owner: filters.owner || undefined,
    categoryId: filters.categoryId ?? undefined,
    maxPrice: filters.maxPrice ?? undefined,
  }
}
