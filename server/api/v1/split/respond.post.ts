import type { ActionResult } from '#shared/contracts/common'
import { splitResponseSchema } from '#shared/validation/split'
import { defineApiHandler } from '#server/core/http/api-handler'
import { getClientIp } from '#server/core/http/client-info'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { hashToken } from '#server/core/security/tokens'
import { assertSiteOpen } from '#server/modules/auth/access-guards'
import { answerInvitation } from '#server/modules/splits/split-response-service'

/** Answer from the e-mailed link (no session needed). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  await enforceRateLimit(event, { name: 'split-respond', limit: 20, windowMs: 10 * 60_000 })
  await assertSiteOpen(null)
  const body = await readValidatedJson(event, splitResponseSchema)
  await answerInvitation({ tokenHash: hashToken(body.token) }, { action: body.action, shareBasisPoints: body.shareBasisPoints ?? null }, getClientIp(event))
  return { message: translateForRequest(event, body.action === 'accept' ? 'api.splitAccepted' : 'api.splitRejected') }
})
