import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { requireAuthentication } from '#server/modules/auth/access-guards'
import { createSessionHandoff } from '#server/modules/auth/session-queries'

/**
 * A token to hand the current session over to the page's own host (server/routes/auth/handoff.post.ts): a member
 * signed in through an API host whose cookie never reached the pages' host (a session opened before release 17, or
 * through another tab) repairs it without signing in again.
 */
export default defineApiHandler(async (event): Promise<{ token: string | null }> => {
  preventCaching(event)
  const auth = await requireAuthentication(event, { allowPendingPasswordChange: true })
  return { token: await createSessionHandoff(auth) }
})
