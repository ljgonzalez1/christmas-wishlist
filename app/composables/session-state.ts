import type { Ref } from 'vue'
import type { SessionInfo } from '#shared/contracts/account'

export const SIGNED_OUT_SESSION: Readonly<SessionInfo> = Object.freeze({ user: null, impersonator: null, remember: false })

/** The only copy of the session in the app (server-rendered, hydrated from the payload). */
export function useSessionState(): Ref<SessionInfo> {
  return useState<SessionInfo>('ln-session', () => ({ ...SIGNED_OUT_SESSION }))
}
