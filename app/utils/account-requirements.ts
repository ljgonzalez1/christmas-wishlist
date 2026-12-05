import type { AccountField, RequiredFields, AccountDraftFields } from '#shared/domain/required-fields'
import { ACCOUNT_FIELD_INPUTS, describeAccountPresence, listMissingFields } from '#shared/domain/required-fields'

/** Field → "required" message for every configurable account field the draft lacks (the server checks it again). */
export function findMissingAccountFields(draft: AccountDraftFields, required: RequiredFields<AccountField>, ignoredFields: readonly AccountField[], message: string): Record<string, string> {
  const missing = listMissingFields(describeAccountPresence(draft), required).filter(field => !ignoredFields.includes(field))
  return Object.fromEntries(missing.map(field => [ACCOUNT_FIELD_INPUTS[field], message]))
}
