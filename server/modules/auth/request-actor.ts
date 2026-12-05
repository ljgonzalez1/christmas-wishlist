import type { H3Event } from 'h3'
import { getClientIp } from '#server/core/http/client-info'
import type { AuditActor } from '../audit/audit-actions'
import { buildAuditActor, type AuthContext } from './auth-context'

/** Who is acting in this request, for the audit log. */
export function buildRequestActor(event: H3Event, auth: AuthContext | null): AuditActor {
  return buildAuditActor(auth, getClientIp(event))
}
