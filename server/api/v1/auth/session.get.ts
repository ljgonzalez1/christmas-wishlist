import type { SessionInfo } from '#shared/contracts/account'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { getSessionInfo } from '#server/modules/auth/session-queries'

/** The current session (or an empty one). Server-side rendering reads it to render without flicker. */
export default defineApiHandler(async (event): Promise<SessionInfo> => {
  preventCaching(event)
  return await getSessionInfo(event)
})
