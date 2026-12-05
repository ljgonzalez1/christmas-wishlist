import type { SplitInvitationView } from '#shared/contracts/split'
import { linkTokenSchema } from '#shared/validation/auth'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { hashToken } from '#server/core/security/tokens'
import { assertSiteOpen } from '#server/modules/auth/access-guards'
import { getPublicInvitationView } from '#server/modules/splits/split-view-service'

/** What an e-mailed invitation is about (POST so the token never lands in logs). */
export default defineApiHandler(async (event): Promise<SplitInvitationView> => {
  await enforceRateLimit(event, { name: 'split-view', limit: 30, windowMs: 10 * 60_000 })
  await assertSiteOpen(null)
  preventCaching(event)
  const { token } = await readValidatedJson(event, linkTokenSchema)
  return await getPublicInvitationView(hashToken(token))
})
