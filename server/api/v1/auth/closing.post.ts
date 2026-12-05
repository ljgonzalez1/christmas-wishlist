import { getDatabase } from '#server/core/database/connection'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { findAuthentication } from '#server/modules/auth/authentication'
import { markSessionClosing } from '#server/modules/auth/session-repository'

/**
 * The last open page of a session without "keep me signed in" is closing (sent with navigator.sendBeacon). The
 * session ends a moment later unless a page answers first (a reload, another tab); see session-lifetime.
 */
export default defineApiHandler(async (event): Promise<{ closing: boolean }> => {
  preventCaching(event)
  const auth = await findAuthentication(event)
  const isClosing = Boolean(auth && !auth.remember)
  if (auth && isClosing) await markSessionClosing(getDatabase(), auth.sessionId)
  return { closing: isClosing }
})
