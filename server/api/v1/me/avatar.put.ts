import { getDatabase } from '#server/core/database/connection'
import { ValidationError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readMultipartForm } from '#server/core/http/multipart-form'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { findAccountById } from '#server/modules/accounts/account-repository'
import { assertSiteOpen, requireAuthentication } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { buildImageUrl } from '#server/modules/images/image-url'
import { replaceAvatar } from '#server/modules/profile/profile-service'
import type { AvatarChange } from '#shared/contracts/account'

/** My profile photo (square WebP). The admin's avatar is only seen by the admin. */
export default defineApiHandler(async (event): Promise<AvatarChange> => {
  await enforceRateLimit(event, { name: 'avatar', limit: 10, windowMs: 10 * 60_000 })
  const auth = await requireAuthentication(event)
  await assertSiteOpen(auth)
  const form = await readMultipartForm(event, { fileField: 'avatar' })
  if (!form.file) throw new ValidationError({ avatar: createDeferredMessage('errors.photoMissing') })
  await replaceAvatar(auth.account, { file: form.file, metadata: form.photoMetadata })
  await recordAudit(buildRequestActor(event, auth), 'avatar_updated', { type: 'user', id: auth.account.id })
  const updated = await findAccountById(getDatabase(), auth.account.id)
  return { avatarUrl: buildImageUrl('profiles', auth.account.publicId, updated?.avatarImageId ?? null) }
})
