import type { H3Event } from 'h3'
import { TUNING } from '#shared/config/tuning'
import { getClientIp } from './client-info'

/** Where a request came from, as far as the server can tell (shown to the admin with a sign-up request). */
export interface RequestOrigin {
  ip: string | null
  userAgent: string | null
}

const USER_AGENT_MAX_LENGTH = TUNING.serverCoreHttpRequestOrigin.USER_AGENT_MAX_LENGTH

export function readRequestOrigin(event: H3Event): RequestOrigin {
  const userAgent = (getRequestHeader(event, 'user-agent') ?? '').slice(0, USER_AGENT_MAX_LENGTH).trim()
  return { ip: getClientIp(event), userAgent: userAgent || null }
}
