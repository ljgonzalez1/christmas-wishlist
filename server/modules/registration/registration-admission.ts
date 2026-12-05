import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { joinPersonNames } from '#shared/text/person-names'
import type { RegistrationComplete } from '#shared/validation/auth'
import { getDatabase } from '#server/core/database/connection'
import { ValidationError } from '#server/core/errors/app-errors'
import { isUsernameTaken } from '../accounts/account-repository'
import { assertRequiredAccountFields } from '../accounts/account-requirements'
import { assertPhoneFree } from '../accounts/phone-uniqueness'
import { assertNamesNotReserved } from '../accounts/reserved-names'
import { assertUsernameNotReserved } from '../accounts/reserved-usernames'
import { processAvatar } from '../images/image-processing'
import { assertPasswordAccepted } from '../passwords/password-validator'
import type { AvatarUpload } from '../profile/profile-service'
import { assertRegistrationOpen } from './registration-service'

/**
 * Whether a person may become a member with what they typed (16.13.1: the admission phase of completeRegistration,
 * in the same order as before). Nothing is written here.
 */

/** The photo (required unless the admin says otherwise) is checked BEFORE the account exists: nothing half-created. */
export async function assertUsableAvatar(avatar: AvatarUpload | null): Promise<void> {
  if (avatar) await processAvatar(avatar.file.data)
}

export async function assertAdmissible(input: RegistrationComplete, email: string, invitationId: string | null): Promise<void> {
  if (input.password !== input.passwordConfirm) throw new ValidationError({ passwordConfirm: createDeferredMessage('password.issueMismatch') })
  await assertPasswordAccepted(input.password, { username: input.username, email, name: joinPersonNames(input.givenNames, input.familyNames), nickname: input.nickname ?? null })
  // Invited people sign up even when sign-up is closed or needs approval (16.9.0): the admin allowed the invitation
  if (!invitationId) await assertRegistrationOpen()
  await assertRequiredAccountFields(input, ['email'])
  await assertPhoneFree(input.phone ?? null, null)
  assertUsernameNotReserved(input.username, 'username')
  // Nothing that passes for the staff or the admin: "santo.admin" when the admin is "santoadmin" (16.6)
  await assertNamesNotReserved({ username: input.username, givenNames: input.givenNames, familyNames: input.familyNames, nickname: input.nickname })
  if (await isUsernameTaken(getDatabase(), input.username)) throw new ValidationError({ username: createDeferredMessage('errors.usernameTaken') })
}
