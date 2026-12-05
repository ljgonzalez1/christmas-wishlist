import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { getDatabase, type QueryRunner } from '#server/core/database/connection'
import { ValidationError } from '#server/core/errors/app-errors'
import { isUniqueViolation } from '#server/core/errors/database-errors'

/**
 * One phone per account (16.9.0; the database refuses a repeated one too). Checked before an account is created or a
 * phone is saved, so the person is told on the phone field instead of getting a generic error.
 */
export async function isPhoneTaken(runner: QueryRunner, phone: string, exceptUserId: string | null): Promise<boolean> {
  const [row] = await runner<{ taken: boolean }[]>`
    SELECT EXISTS (SELECT 1 FROM user_profiles WHERE phone = ${phone} AND user_id IS DISTINCT FROM ${exceptUserId}::uuid) AS taken`
  return row?.taken ?? false
}

/** @throws ValidationError on "phone" when another account has it. */
export async function assertPhoneFree(phone: string | null, exceptUserId: string | null): Promise<void> {
  if (phone && await isPhoneTaken(getDatabase(), phone, exceptUserId)) throw new ValidationError({ phone: createDeferredMessage('errors.phoneTaken') })
}

/** A save that raced another account to the same phone: told on the phone field. */
export function rethrowPhoneConflict(error: unknown): never {
  if (isUniqueViolation(error) && String((error as { constraint_name?: string }).constraint_name ?? (error as Error).message).includes('user_profiles_phone_unique')) {
    throw new ValidationError({ phone: createDeferredMessage('errors.phoneTaken') })
  }
  throw error
}
