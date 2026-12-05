import type { CredentialChangeResult } from '#shared/contracts/common'
import { adminEmailSchema } from '#shared/validation/admin-accounts'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { clearSessionCookies } from '#server/modules/auth/session-cookies'
import { changeAdminEmail } from '#server/modules/credentials/email-change-service'

/** The admin changes (or removes) its own e-mail with its password; it is signed out everywhere. */
export default defineApiHandler(async (event): Promise<CredentialChangeResult> => {
  await enforceRateLimit(event, { name: 'admin-email', limit: 5, windowMs: 10 * 60_000 })
  const auth = await requireAdmin(event)
  const body = await readValidatedJson(event, adminEmailSchema)
  await changeAdminEmail(auth.account, body.newEmail, body.currentPassword, buildRequestActor(event, auth))
  clearSessionCookies(event)
  return { signedOut: true, message: translateForRequest(event, 'auth.signedOutEverywhere') }
})
