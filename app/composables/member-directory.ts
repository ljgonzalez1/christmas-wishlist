import { TUNING } from '#shared/config/tuning'
import { refDebounced } from '@vueuse/core'
import { USER_STATUSES, type UserStatus } from '#shared/constants/statuses'
import { loadPageData } from '~/utils/page-data'
import { useAdminMemberService } from './services'

export type MemberStatusFilter = UserStatus | 'all'
export const MEMBER_STATUS_FILTERS: readonly MemberStatusFilter[] = ['all', ...USER_STATUSES]
const SEARCH_DEBOUNCE_MS = TUNING.appComposablesMemberDirectory.SEARCH_DEBOUNCE_MS

function readStatusFilter(queryValue: unknown): MemberStatusFilter {
  return MEMBER_STATUS_FILTERS.find(filter => filter === queryValue) ?? 'all'
}

/**
 * The admin's account list with a status filter (kept in `?status=`) and a search. Requests approved from the
 * e-mail (another tab or device) show up as soon as this tab is visible again.
 */
export async function useMemberDirectory() {
  const memberService = useAdminMemberService()
  const route = useRoute()
  const status = ref<MemberStatusFilter>(readStatusFilter(route.query.status))
  const search = ref('')
  const debouncedSearch = refDebounced(search, SEARCH_DEBOUNCE_MS)
  // Watchers and hooks before the await: after it there is no current component (Vue warns and never runs them)
  watch(status, (selected) => {
    void navigateTo({ path: route.path, query: { ...route.query, status: selected === 'all' ? undefined : selected } }, { replace: true })
  })
  function refreshWhenVisible(): void {
    if (document.visibilityState === 'visible') void refreshMembers()
  }
  onMounted(() => document.addEventListener('visibilitychange', refreshWhenVisible))
  onBeforeUnmount(() => document.removeEventListener('visibilitychange', refreshWhenVisible))

  const { data: members, refresh: refreshMembers } = await useAsyncData('admin-members', () => loadPageData(async () => (await memberService.listMembers({ status: status.value, search: debouncedSearch.value || null })).items), {
    default: () => [], watch: [status, debouncedSearch],
  })

  return { status, search, members, refreshMembers }
}
