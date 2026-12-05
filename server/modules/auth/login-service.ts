import type { H3Event } from 'h3'
import { LOGIN_LOCK_SECONDS, LOGIN_MAX_FAILURES } from '#shared/constants/limits'
import { getDatabase } from '#server/core/database/connection'
import { ForbiddenError, LockedError, UnauthorizedError } from '#server/core/errors/app-errors'
import { getClientIp } from '#server/core/http/client-info'
import { hashPassword, isPasswordCorrect, isRehashNeeded } from '#server/core/security/password-hashing'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { findAccountByLogin } from '../accounts/account-repository'
import type { Account } from '../accounts/account-types'
import { findPasswordHash, recordFailedLogin, recordSuccessfulLogin, replacePasswordHash } from '../accounts/credential-repository'
import { recordAudit } from '../audit/audit-service'
import { getSiteSettings } from '../settings/site-settings-service'
import { assertSiteOpen } from './access-guards'
import { clearAdminSessionCookie } from './session-cookies'
import { planSession, startSession } from './session-service'

export interface SignInCredentials {
  login: string
  password: string
  remember: boolean
}

const LOGIN_RATE = { name: 'login', limit: 10, windowMs: 60_000 }
const LOGIN_ACCOUNT_RATE = { name: 'login-account', limit: 20, windowMs: 15 * 60_000 }

function computeLockSeconds(account: Account): number {
  return account.lockedUntil ? Math.ceil((account.lockedUntil.getTime() - Date.now()) / 1000) : 0
}

/** After LOGIN_MAX_FAILURES consecutive failures every further failure locks the account for a few seconds. */
async function registerFailure(event: H3Event, account: Account): Promise<void> {
  const failedLogins = account.failedLogins + 1
  const lockedUntil = failedLogins >= LOGIN_MAX_FAILURES ? new Date(Date.now() + LOGIN_LOCK_SECONDS * 1000) : null
  await recordFailedLogin(getDatabase(), account.id, failedLogins, lockedUntil)
  await recordAudit({ actorId: null, impersonatorId: null, ip: getClientIp(event) }, 'login_failed', { type: 'user', id: account.id })
}

/** The account state is only revealed once the password proved who is asking. */
function assertAccountActive(account: Account): void {
  if (account.status === 'pending') throw new ForbiddenError('errors.pending', { status: 'pending' })
  if (account.status === 'blocked') throw new ForbiddenError('errors.blocked', { status: 'blocked' })
}

async function verifyCredentials(event: H3Event, account: Account | null, password: string): Promise<Account> {
  const lockSeconds = account ? computeLockSeconds(account) : 0
  if (account && lockSeconds > 0) {
    await isPasswordCorrect(password, null)
    throw new LockedError('errors.locked', { seconds: lockSeconds })
  }
  const storedHash = account ? await findPasswordHash(getDatabase(), account.id) : null
  if (!(await isPasswordCorrect(password, storedHash)) || !account) {
    if (account) await registerFailure(event, account)
    throw new UnauthorizedError('errors.badCredentials')
  }
  if (storedHash && isRehashNeeded(storedHash)) await replacePasswordHash(getDatabase(), account.id, await hashPassword(password))
  return account
}

/**
 * Signs in with username or e-mail. Wrong credentials never tell whether the account exists; repeated failures
 * lock the account for LOGIN_LOCK_SECONDS. During maintenance only the admin can sign in.
 */
export async function signIn(event: H3Event, credentials: SignInCredentials): Promise<SignInOutcome> {
  await enforceRateLimit(event, LOGIN_RATE)
  await enforceRateLimit(event, LOGIN_ACCOUNT_RATE, credentials.login)
  const account = await verifyCredentials(event, await findAccountByLogin(getDatabase(), credentials.login), credentials.password)
  return await completeSignIn(event, account, credentials.remember, 'login')
}

export interface SignInOutcome {
  /** The person enters the app for the first time: the browser opens the profile so they complete it */
  isFirstSignIn: boolean
}

/** What signing in ends with, once the person is proven. */
export async function completeSignIn(event: H3Event, account: Account, remember: boolean, action: 'login'): Promise<SignInOutcome> {
  assertAccountActive(account)
  if (account.role !== 'admin') await assertSiteOpen(null)
  const isPasswordChangePending = account.mustChangePassword && account.role !== 'admin'
  const isFirstSignIn = account.welcomedAt === null && !isPasswordChangePending
  await recordSuccessfulLogin(getDatabase(), account.id, isFirstSignIn)
  await startSession(event, account, planSession({ remember, impersonatorId: null, sessionDays: (await getSiteSettings()).sessionDays }))
  clearAdminSessionCookie(event)
  await recordAudit({ actorId: account.id, impersonatorId: null, ip: getClientIp(event) }, action, { type: 'user', id: account.id })
  return { isFirstSignIn }
}
