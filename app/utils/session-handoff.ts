import { isSessionShared, listApiBases } from '#shared/network/api-bases'
import type { ClientNetwork } from '#shared/contracts/settings'

/**
 * After signing in through an API host whose session cookie does not reach this page's host, the session is handed
 * over to this host too (server/routes/auth/handoff.post.ts): the pages' server rendering then sees the member.
 * Nothing to do when every API address is on this host or shares the session domain. Never fatal: without it the
 * site still works in the browser, only the server's first HTML shows the page signed out.
 */
/** Whether some API address of this page keeps its session cookie on another host. */
export function isSessionHandoffNeeded(network: Pick<ClientNetwork, 'apiEntries' | 'cookieDomain'>): boolean {
  if (typeof window === 'undefined') return false
  const page = { host: window.location.host, origin: window.location.origin }
  return listApiBases(network, page).some(base => !base.startsWith('/') && !isSessionShared(window.location.hostname, new URL(base).hostname, network.cookieDomain))
}

/** @returns whether this host now has the session cookie too */
export async function shareSessionWithPage(token: string | null, network: Pick<ClientNetwork, 'apiEntries' | 'cookieDomain'>): Promise<boolean> {
  if (!token || !isSessionHandoffNeeded(network)) return false
  try {
    await $fetch('/auth/handoff', { method: 'POST', body: { token }, headers: { 'x-requested-with': 'lista-navidena' }, credentials: 'same-origin', retry: 1, timeout: 10_000 })
    return true
  }
  catch {
    // The API's own cookie still works for every request the browser makes
    return false
  }
}

const REPAIR_KEY = 'ln-session-handoff-tried'
const REPAIR_PAUSE_MS = 120_000

/**
 * A page shown signed out although the browser IS signed in: its session cookie lives only on the API's host (signed
 * in through it before this page's host had one, or the hand-over failed). The session is handed over to this host;
 * the caller then reloads the page signed in. At most once per tab every couple of minutes (canTrySessionRepair).
 * @returns whether this host now has the session
 */
export async function restorePageSession(
  network: Pick<ClientNetwork, 'apiEntries' | 'cookieDomain'>,
  service: { fetchSession: () => Promise<{ user: unknown }>, requestHandoff: () => Promise<{ token: string | null }> },
): Promise<boolean> {
  if (!isSessionHandoffNeeded(network) || !canTrySessionRepair()) return false
  const current = await service.fetchSession().catch(() => null)
  if (!current?.user) return false
  const { token } = await service.requestHandoff().catch(() => ({ token: null }))
  return await shareSessionWithPage(token, network)
}

/** One repair per tab every couple of minutes at most (a host that refuses the cookie must never loop reloads). */
export function canTrySessionRepair(): boolean {
  try {
    const last = Number(sessionStorage.getItem(REPAIR_KEY) ?? 0)
    if (Date.now() - last < REPAIR_PAUSE_MS) return false
    sessionStorage.setItem(REPAIR_KEY, String(Date.now()))
    return true
  }
  catch {
    return false
  }
}
