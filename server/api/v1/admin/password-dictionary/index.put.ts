import type { AdminPasswordPolicyView } from '#shared/contracts/password'
import { PASSWORD_DICTIONARY_MAX_BYTES } from '#shared/constants/limits'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { ValidationError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readMultipartForm } from '#server/core/http/multipart-form'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { getCustomDictionaryStatus, replaceCustomDictionary } from '#server/modules/passwords/custom-dictionary-service'
import { getAdminPolicyView } from '#server/modules/passwords/password-policy-views'

/** Replaces the list of banned passwords with a .txt file (one password per line, field "file"). */
export default defineApiHandler(async (event): Promise<AdminPasswordPolicyView> => {
  await enforceRateLimit(event, { name: 'password-dictionary', limit: 10, windowMs: 10 * 60_000 })
  const auth = await requireAdmin(event)
  const form = await readMultipartForm(event, {
    fileField: 'file', maxBytes: PASSWORD_DICTIONARY_MAX_BYTES, tooLargeMessage: 'common.fileTooLarge', extraFileMessage: 'errors.oneFile',
  })
  if (!form.file) throw new ValidationError({ file: createDeferredMessage('errors.dictionaryType') })
  await replaceCustomDictionary(form.file, auth.account.id)
  const status = await getCustomDictionaryStatus()
  await recordAudit(buildRequestActor(event, auth), 'password_dictionary_uploaded', { type: 'settings', id: 'password_dictionary' }, {
    words: status.words, fileName: status.fileName,
  })
  return await getAdminPolicyView()
})
