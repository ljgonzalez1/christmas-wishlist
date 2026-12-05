import { VERIFICATION_RESEND_SECONDS, VERIFICATION_TTL_MINUTES } from '#shared/constants/limits'
import { registrationStartSchema } from '#shared/validation/auth'
import { BadRequestError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { resolveRequestLocale } from '#server/core/i18n/request-locale'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertSiteOpen } from '#server/modules/auth/access-guards'
import { startRegistration } from '#server/modules/registration/registration-service'
import { getMailSettings } from '#server/modules/mail/mail-settings-service'
import { getSenderAddress } from '#server/modules/mail/mail-transport'
import type { RegistrationStarted } from '#shared/contracts/account'

/** Step 1 of signing up: a code and a link go to the address (always the same answer), or the ticket at once without codes. */
export default defineApiHandler(async (event): Promise<RegistrationStarted> => {
  await enforceRateLimit(event, { name: 'register-start', limit: 8, windowMs: 30 * 60_000 })
  await assertSiteOpen(null)
  const body = await readValidatedJson(event, registrationStartSchema)
  const headerInstance = getRequestHeader(event, 'x-client-instance')
  if (headerInstance && headerInstance !== body.instanceId) throw new BadRequestError('errors.instance')
  const ticket = await startRegistration({ ...body, locale: body.locale ?? resolveRequestLocale(event) })
  const mailSettings = await getMailSettings()
  return {
    message: translateForRequest(event, 'api.registerSent'), ttlMinutes: VERIFICATION_TTL_MINUTES, resendInSeconds: VERIFICATION_RESEND_SECONDS,
    sender: { name: mailSettings.fromName, address: getSenderAddress(mailSettings) }, ticket,
  }
})
