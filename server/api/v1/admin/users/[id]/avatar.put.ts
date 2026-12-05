import type { AdminAccountView } from '#shared/contracts/admin'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { ValidationError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteUuid } from '#server/core/http/input'
import { readMultipartForm } from '#server/core/http/multipart-form'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { getMemberAccountView } from '#server/modules/membership/admin-accounts-service'
import { findMemberAccount } from '#server/modules/membership/membership-lifecycle-service'
import { replaceAvatar } from '#server/modules/profile/profile-service'

export default defineApiHandler(async (event): Promise<AdminAccountView> => {
  await enforceRateLimit(event, { name: 'admin-avatar', limit: 30, windowMs: 10 * 60_000 })
  const auth = await requireAdmin(event)
  const member = await findMemberAccount(readRouteUuid(event))
  const form = await readMultipartForm(event, { fileField: 'avatar' })
  if (!form.file) throw new ValidationError({ avatar: createDeferredMessage('errors.photoMissing') })
  await replaceAvatar(member, { file: form.file, metadata: form.photoMetadata, source: 'admin' })
  await recordAudit(buildRequestActor(event, auth), 'admin_avatar_updated', { type: 'user', id: member.id })
  return await getMemberAccountView(member.id, buildViewer(auth))
})
