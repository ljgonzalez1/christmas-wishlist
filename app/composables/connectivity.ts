import type { Ref } from 'vue'

/**
 * The connection as the site experiences it: "online", "offline" (nothing answers after the admin's number of
 * checks) or "maintenance" (the admin closed the site to members). Offline and in maintenance the site is read-only:
 * pages and data come from the copies saved on this device and nothing is sent. Starts "online" on the server and
 * during hydration (so the markup matches); the monitor (plugins/07.connectivity.client.ts) changes it afterwards.
 */
export type ConnectionState = 'online' | 'offline' | 'maintenance'

/** Whose side the trouble is on: the person's own network, or the server */
export type ConnectionCause = 'network' | 'server'

/** What just ended (shown green for a moment), or null */
export type ConnectionRecovery = 'offline' | 'maintenance' | null

export function useConnectionState(): Ref<ConnectionState> {
  return useState<ConnectionState>('ln-connection', () => 'online')
}

export function useConnectionCause(): Ref<ConnectionCause> {
  return useState<ConnectionCause>('ln-connection-cause', () => 'network')
}

export function useConnectionRecovery(): Ref<ConnectionRecovery> {
  return useState<ConnectionRecovery>('ln-connection-recovery', () => null)
}

/** Offline or in maintenance: only saved copies are read and no change can be sent. */
export function isReadOnlyConnection(state: ConnectionState): boolean {
  return state !== 'online'
}

/** Short notices from the top (slow link, a passing problem, back online). */
export type ConnectivityNoticeKind = 'slow' | 'unstableNetwork' | 'unstableServer' | 'backRefreshed' | 'maintenanceOver'

export interface ConnectivityNotice {
  id: number
  kind: ConnectivityNoticeKind
}

export function useConnectivityNotices(): Ref<ConnectivityNotice[]> {
  return useState<ConnectivityNotice[]>('ln-connectivity-notices', () => [])
}
