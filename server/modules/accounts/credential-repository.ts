import type { QueryRunner } from '#server/core/database/connection'

/** Passwords, e-mail and sign-in state: the security-relevant columns of an account. */
export interface PasswordUpdate {
  passwordHash: string
  /** Set when the admin keeps a password that breaks the policy (only the admin may) */
  policyExempt: boolean
  /** The admin may force a member to choose a new password at the next sign-in */
  mustChangePassword: boolean
}

export async function findPasswordHash(runner: QueryRunner, accountId: string): Promise<string | null> {
  const [row] = await runner<{ passwordHash: string }[]>`SELECT password_hash FROM users WHERE id = ${accountId}`
  return row?.passwordHash ?? null
}

export async function updatePassword(runner: QueryRunner, accountId: string, update: PasswordUpdate): Promise<void> {
  await runner`
    UPDATE users SET password_hash = ${update.passwordHash}, password_policy_exempt = ${update.policyExempt},
      must_change_password = ${update.mustChangePassword}, password_changed_at = now(), failed_logins = 0, locked_until = NULL
    WHERE id = ${accountId}`
}

/** Re-hashing with the current cost keeps every other password attribute. */
export async function replacePasswordHash(runner: QueryRunner, accountId: string, passwordHash: string): Promise<void> {
  await runner`UPDATE users SET password_hash = ${passwordHash} WHERE id = ${accountId}`
}

export async function requirePasswordChange(runner: QueryRunner, accountId: string): Promise<void> {
  await runner`UPDATE users SET must_change_password = true WHERE id = ${accountId} AND role = 'user'`
}

export async function updateEmail(runner: QueryRunner, accountId: string, email: string | null, isVerified: boolean): Promise<void> {
  await runner`UPDATE users SET email = ${email}, email_verified_at = ${isVerified && email ? new Date() : null} WHERE id = ${accountId}`
}

export async function recordFailedLogin(runner: QueryRunner, accountId: string, failedLogins: number, lockedUntil: Date | null): Promise<void> {
  await runner`UPDATE users SET failed_logins = ${failedLogins}, locked_until = ${lockedUntil} WHERE id = ${accountId}`
}

/** `isWelcome`: this sign-in opens the profile for the first time (it is remembered, so it happens once). */
export async function recordSuccessfulLogin(runner: QueryRunner, accountId: string, isWelcome: boolean): Promise<void> {
  await runner`
    UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = now(),
           welcomed_at = CASE WHEN ${isWelcome} THEN COALESCE(welcomed_at, now()) ELSE welcomed_at END
     WHERE id = ${accountId}`
}

/** Invalidates every token issued to the account (sessions, bearer tokens of other devices). */
export async function incrementTokenVersion(runner: QueryRunner, accountId: string): Promise<void> {
  await runner`UPDATE users SET token_version = token_version + 1 WHERE id = ${accountId}`
}

export async function updateMustChangePassword(runner: QueryRunner, accountId: string, mustChangePassword: boolean): Promise<void> {
  await runner`UPDATE users SET must_change_password = ${mustChangePassword} WHERE id = ${accountId} AND role = 'user'`
}

export async function updateUsername(runner: QueryRunner, accountId: string, username: string): Promise<void> {
  await runner`UPDATE users SET username = ${username} WHERE id = ${accountId}`
}
