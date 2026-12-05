import type { LocaleCode } from '#shared/i18n/locale-codes'
import type { SetupFinish } from '#shared/validation/infrastructure'
import { getAppConfig } from '#server/core/config/app-config'
import { getDatabase, type QueryRunner } from '#server/core/database/connection'
import { ConflictError } from '#server/core/errors/app-errors'
import { logger } from '#server/core/logging/logger'
import { hashPassword } from '#server/core/security/password-hashing'
import { createPublicId } from '#server/core/security/tokens'
import { findAdministrator, insertAccount, isUsernameTaken } from '../accounts/account-repository'
import { updateEmail, updatePassword } from '../accounts/credential-repository'
import { signOutEverywhere } from '../auth/session-service'

/**
 * The single administrator: the first account, created by the setup (it may change its username later in the panel). Its password
 * follows no policy (the only account allowed to skip it). Recovery: ADMIN_RESET_PASSWORD in .env sets a new
 * password on the next start and signs it out everywhere.
 */
type SetupAdministrator = SetupFinish['administrator']

/** @returns the new account's id */
export async function createAdministrator(runner: QueryRunner, admin: SetupAdministrator, locale: LocaleCode): Promise<string> {
  if (await findAdministrator(runner)) throw new ConflictError('errors.setupDone')
  if (await isUsernameTaken(runner, admin.username)) throw new ConflictError('errors.usernameTaken')
  const passwordHash = await hashPassword(admin.password)
  const accountId = crypto.randomUUID()
  await insertAccount(runner, accountId, createPublicId(), {
    username: admin.username, email: admin.email, emailVerified: false, passwordHash, role: 'admin', status: 'active', mustChangePassword: false,
    createdBy: null, givenNames: admin.givenNames, familyNames: admin.familyNames ?? null, locale,
  })
  await updatePassword(runner, accountId, { passwordHash, policyExempt: true, mustChangePassword: false })
  await updateEmail(runner, accountId, admin.email, true)
  logger.info('administrator created by the setup', { username: admin.username })
  return accountId
}

/** ADMIN_RESET_PASSWORD set in .env: the admin's password becomes it, every session ends. */
export async function applyAdministratorReset(): Promise<void> {
  const newPassword = getAppConfig().ADMIN_RESET_PASSWORD
  if (!newPassword) return
  const admin = await findAdministrator(getDatabase())
  if (!admin) return
  const passwordHash = await hashPassword(newPassword)
  await getDatabase().begin(async (transaction) => {
    await updatePassword(transaction, admin.id, { passwordHash, policyExempt: true, mustChangePassword: false })
    await signOutEverywhere(transaction, admin.id)
  })
  logger.warn('ADMIN_RESET_PASSWORD: the administrator\'s password was replaced and every session revoked. Remove it from .env now.')
}
