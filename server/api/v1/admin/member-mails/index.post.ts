import type { AdminMailSent } from '#shared/contracts/member-mails'
import { adminMailSchema } from '#shared/validation/member-mails'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { sendAdminMail } from '#server/modules/member-mails/admin-mail-service'

/** 16.9.0: the admin's own e-mail to one or several members (each one within their own count). */
export default defineApiHandler(async (event): Promise<AdminMailSent> => {
  await enforceRateLimit(event, { name: 'admin-member-mail', limit: 30, windowMs: 10 * 60_000 })
  const auth = await requireAdmin(event)
  const input = await readValidatedJson(event, adminMailSchema)
  const results = await sendAdminMail(auth.account.id, input, buildRequestActor(event, auth))
  const sent = results.filter(result => result.outcome === 'sent').length
  return { message: translateForRequest(event, 'admin.memberMails.sentCount', { count: sent, total: results.length }), results }
}, { once: true })
