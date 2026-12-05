import { getDatabase } from '#server/core/database/connection'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { findAuthentication } from '#server/modules/auth/authentication'
import { recordSessionActivity } from '#server/modules/auth/session-repository'

/**
 * 16.11.1: an open page of a session without "keep me signed in" says it is still there — at once after loading
 * (a reload answered from this device's copy also cancels the closing its unload announced), every few minutes and
 * when the connection comes back. A write, so it reaches the server during maintenance too (reads are then answered
 * from the device); it never signs anybody out.
 */
export default defineApiHandler(async (event): Promise<{ active: boolean }> => {
  preventCaching(event)
  const auth = await findAuthentication(event)
  if (auth) await recordSessionActivity(getDatabase(), auth.sessionId)
  return { active: auth !== null }
})
