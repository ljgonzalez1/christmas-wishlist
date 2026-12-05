import { ACCOUNT_FIELD_INPUTS, describeAccountPresence, listMissingFields, type AccountDraftFields, type AccountField } from '#shared/domain/required-fields'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { ValidationError } from '#server/core/errors/app-errors'
import { getSiteSettings } from '../settings/site-settings-service'

/**
 * Rejects a NEW account that lacks a field the admin made mandatory (names, username and password are checked by the
 * schemas). `ignoredFields`: what the flow guarantees or adds later (a verified e-mail at sign-up; the admin adds a
 * photo after creating the account). Existing accounts are never re-checked.
 */
export async function assertRequiredAccountFields(draft: AccountDraftFields, ignoredFields: readonly AccountField[] = []): Promise<void> {
  const required = (await getSiteSettings()).accountRequiredFields
  const missing = listMissingFields(describeAccountPresence(draft), required).filter(field => !ignoredFields.includes(field))
  if (!missing.length) return
  const message = createDeferredMessage('validation.required')
  throw new ValidationError(Object.fromEntries(missing.map(field => [ACCOUNT_FIELD_INPUTS[field], message])))
}
