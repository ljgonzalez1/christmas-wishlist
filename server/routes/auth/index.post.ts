import { PAGE_PATHS } from '#shared/constants/routes'
import { loginSchema } from '#shared/validation/auth'
import { AppError } from '#server/core/errors/app-errors'
import { getRequestHost } from '#server/core/http/hosts'
import { describeError, logger } from '#server/core/logging/logger'
import { requireAuthentication } from '#server/modules/auth/access-guards'
import { signIn } from '#server/modules/auth/login-service'

/**
 * The sign-in form when the page's script is not running (JavaScript off, or pressed before the page finished
 * loading): the form is POSTed here, so the username and the password travel in the body, never in the address
 * (nor in a log, a history entry or a proxy's records). The answer is always a redirect: to the landing page when
 * it worked, back to /auth with a short error code otherwise (never the credentials). Only a form of the site itself
 * is accepted (Origin, or Sec-Fetch-Site / Referer when the browser sends no Origin).
 */
const ERROR_CODES: Readonly<Record<string, string>> = {
  'errors.badCredentials': 'credentials',
  'errors.locked': 'locked',
  'errors.rateLimited': 'locked',
  'errors.pending': 'pending',
  'errors.blocked': 'blocked',
  'errors.maintenance': 'maintenance',
}
const MAX_NEXT_LENGTH = 512

function readHost(value: string | undefined): string | null {
  if (!value) return null
  try {
    return new URL(value).host.toLowerCase()
  }
  catch {
    return null
  }
}

function isFormOfThisSite(host: string, origin: string | undefined, fetchSite: string | undefined, referer: string | undefined): boolean {
  if (origin && origin !== 'null') return readHost(origin) === host
  if (fetchSite) return fetchSite === 'same-origin'
  return readHost(referer) === host
}

/** Only a path of this site ("/me", never "//other.example" or "https://…"). */
function readNextPath(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > MAX_NEXT_LENGTH) return null
  return value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') ? value : null
}

function buildSignInReturnPath(code: string, next: string | null): string {
  const query = new URLSearchParams({ error: code })
  if (next) query.set('next', next)
  return `${PAGE_PATHS.signIn}?${query.toString()}`
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const host = getRequestHost(event).toLowerCase()
  if (!isFormOfThisSite(host, getRequestHeader(event, 'origin'), getRequestHeader(event, 'sec-fetch-site'), getRequestHeader(event, 'referer'))) {
    return sendRedirect(event, buildSignInReturnPath('origin', null), 303)
  }
  const form = await readBody<Record<string, unknown>>(event).catch(() => null)
  const next = readNextPath(getQuery(event).next ?? form?.next)
  const parsed = loginSchema.safeParse({ login: form?.username, password: form?.password, remember: form?.remember === 'on' || form?.remember === 'true' })
  if (!parsed.success) return sendRedirect(event, buildSignInReturnPath('missing', next), 303)
  try {
    const outcome = await signIn(event, { login: parsed.data.login, password: parsed.data.password, remember: parsed.data.remember === true })
    const auth = await requireAuthentication(event, { allowPendingPasswordChange: true })
    const isAdmin = auth.account.role === 'admin'
    const landing = auth.account.mustChangePassword && !isAdmin
      ? PAGE_PATHS.newPassword
      : outcome.isFirstSignIn ? (isAdmin ? PAGE_PATHS.adminProfile : PAGE_PATHS.settings) : (next ?? PAGE_PATHS.home)
    return sendRedirect(event, landing, 303)
  }
  catch (error) {
    if (!(error instanceof AppError)) logger.error('sign-in without script failed', { error: describeError(error) })
    const code = error instanceof AppError ? ERROR_CODES[error.messageKey] ?? 'unknown' : 'unknown'
    return sendRedirect(event, buildSignInReturnPath(code, next), 303)
  }
})
