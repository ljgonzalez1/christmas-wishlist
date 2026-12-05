import type { Account, Viewer } from '../accounts/account-types'
import type { AuditActor } from '../audit/audit-actions'

/** The admin acting as a member (impersonation). */
export interface ImpersonatorIdentity {
  id: string
  username: string
  name: string
}

export type CredentialTransport = 'cookie' | 'bearer'

/** The authenticated requester. */
export interface AuthContext {
  account: Account
  sessionId: string
  impersonator: ImpersonatorIdentity | null
  transport: CredentialTransport
  /** "Keep me signed in" (a persistent cookie, renewed while used); otherwise the session ends with the last open page */
  remember: boolean
  expiresAt: Date
}

declare module 'h3' {
  interface H3EventContext {
    /** undefined: not resolved yet; null: anonymous */
    auth?: AuthContext | null
  }
}

export function buildViewer(auth: AuthContext): Viewer {
  return { userId: auth.account.id, sessionId: auth.sessionId }
}

export function buildAuditActor(auth: AuthContext | null, ip: string | null): AuditActor {
  return { actorId: auth?.account.id ?? null, impersonatorId: auth?.impersonator?.id ?? null, ip }
}
