import { getCurrentScope, onScopeDispose, type Ref } from 'vue'
import { keepSnapshot, readSnapshot } from '~/utils/data-snapshots'
import { loadPageData } from '~/utils/page-data'
import { useSessionState } from './session-state'

/**
 * Pages that open fast (16.4): when a page is opened again in this tab, its data shows at once from the last answer
 * kept here, and is asked again in the background; the differences replace it when they arrive, while a small Lottie
 * spinner says it is being brought up to date (components/ui/RefreshIndicator.vue). The first page of a visit comes
 * from the server as always; filters, edits and other reloads always ask the server.
 *
 * 16.13.1: every load is ONE prepared query — its parameters, its signature and its account captured together when
 * it starts. An answer is kept under the key of the query that asked for it (never under the filters of the moment
 * it arrives) and is shown only if it is still the latest load of this page, for the same account, on a page still
 * open.
 *
 *   const loader = useCachedQueryLoader('explore-gifts', () => prepareQuery(filters))
 *   const request = useAsyncData('explore-gifts', loader.load, { … })
 *   loader.attach(request.data)
 */
export interface PreparedQuery<TData> {
  /** Everything that changes the answer, in a stable order */
  signature: string
  fetch: () => Promise<TData>
}

interface LoadIdentity {
  account: string
  snapshotKey: string
  generation: number
}

export function useRefreshingCount(): Ref<number> {
  return useState<number>('ln-refreshing', () => 0)
}

/** A page's data without parameters (or whose parameters are part of the key). */
export function useCachedLoader<TData>(key: string, fetchData: () => Promise<TData>) {
  return useCachedQueryLoader(key, () => ({ signature: '', fetch: fetchData }))
}

export function useCachedQueryLoader<TData>(key: string, prepareQuery: () => PreparedQuery<TData>) {
  const nuxtApp = useNuxtApp()
  const session = useSessionState()
  const refreshing = useRefreshingCount()
  let isFirstRun = true
  let isDisposed = false
  let generation = 0
  let latest: LoadIdentity | null = null
  let target: Ref<unknown> | null = null
  let arrived: { data: TData, identity: LoadIdentity } | null = null
  const readAccount = (): string => session.value.user?.id ?? '-'
  const buildIdentity = (signature: string): LoadIdentity => ({ account: readAccount(), snapshotKey: `${readAccount()}|${key}|${signature}`, generation: ++generation })
  const isCurrent = (identity: LoadIdentity): boolean => !isDisposed && identity.generation === latest?.generation && identity.account === readAccount()

  async function fetchAndKeep(query: PreparedQuery<TData>, identity: LoadIdentity): Promise<TData> {
    const data = await loadPageData(query.fetch)
    if (identity.account === readAccount()) keepSnapshot(identity.snapshotKey, data)
    return data
  }

  function refreshInBackground(query: PreparedQuery<TData>, identity: LoadIdentity): void {
    refreshing.value++
    fetchAndKeep(query, identity)
      .then((data) => {
        if (!isCurrent(identity)) return
        if (target) target.value = data
        else arrived = { data, identity }
      })
      // Offline or the server is busy: the copy shown stays (the connection notices say why)
      .catch(() => undefined)
      .finally(() => {
        refreshing.value = Math.max(0, refreshing.value - 1)
      })
  }

  /** The handler for useAsyncData: the kept copy when the page is opened again in the browser, else the server. */
  async function load(): Promise<TData> {
    const query = prepareQuery()
    const identity = buildIdentity(query.signature)
    latest = identity
    const isReopened = isFirstRun && import.meta.client && !nuxtApp.isHydrating
    isFirstRun = false
    const saved = isReopened ? readSnapshot<TData>(identity.snapshotKey) : undefined
    if (saved === undefined) return await fetchAndKeep(query, identity)
    refreshInBackground(query, identity)
    return saved
  }

  /**
   * The data the page shows: updated by the background answer (when still current), and kept for the next time
   * under the key of the load it belongs to. The server's first answer is kept under the query it was made for.
   */
  function attach(data: Ref<unknown>): void {
    target = data
    if (arrived && isCurrent(arrived.identity)) data.value = arrived.data
    arrived = null
    if (!import.meta.client) return
    latest ??= buildIdentity(prepareQuery().signature)
    watch(data, (value) => {
      if (latest && latest.account === readAccount()) keepSnapshot(latest.snapshotKey, value)
    }, { immediate: true })
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      isDisposed = true
      target = null
    })
  }

  return { load, attach }
}
