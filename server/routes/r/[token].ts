import { TUNING } from '#shared/config/tuning'
import type { H3Event } from 'h3'
import { sanitizeText } from '#shared/text/sanitize-text'
import { getDatabase } from '#server/core/database/connection'
import { waitForStartup } from '#server/core/deployment/startup-state'
import { isAppError } from '#server/core/errors/app-errors'
import { getClientIp } from '#server/core/http/client-info'
import { isUserActivatedNavigation } from '#server/core/http/navigation'
import { isSameSiteOrigin } from '#server/core/http/origins'
import { sendPlainPage } from '#server/core/http/plain-page'
import { logger } from '#server/core/logging/logger'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { translate } from '#shared/i18n/translate'
import { findAccountById, findAdministrator } from '#server/modules/accounts/account-repository'
import type { Account } from '#server/modules/accounts/account-types'
import { findAuthentication } from '#server/modules/auth/authentication'
import { applyMemberAction } from '#server/modules/membership/member-actions-service'
import { readReviewDecision, type ReviewDecision } from '#server/modules/registration/account-review-service'
import { buildConfirmationPage, buildDonePage, buildMessagePage, buildNotPendingPage } from '#server/modules/registration/review-page'
import { getLastKnownDefaultLocale, getSiteSettings } from '#server/modules/settings/site-settings-service'

const REASON_MAX_LENGTH = TUNING.serverRoutesRToken.REASON_MAX_LENGTH

async function isAdminBrowser(event: H3Event): Promise<boolean> {
  const auth = await findAuthentication(event).catch(() => null)
  return auth?.account.role === 'admin' && !auth.impersonator
}

async function readReason(event: H3Event, decision: ReviewDecision): Promise<string | null> {
  if (decision.decision === 'approve' || event.method !== 'POST') return null
  const form = await readBody<Record<string, string> | null>(event).catch(() => null)
  return sanitizeText(String(form?.reason ?? ''), { multiline: true }).slice(0, REASON_MAX_LENGTH) || null
}

/** Applies the decision with the admin recorded as actor ("via e-mail"). */
async function applyDecision(event: H3Event, applicant: Account, decision: ReviewDecision, admin: Account | null): Promise<string | null> {
  try {
    await applyMemberAction(applicant, decision.decision, await readReason(event, decision), {
      actorId: admin?.id ?? null, impersonatorId: null, ip: getClientIp(event),
    }, true)
    return null
  }
  catch (error) {
    return isAppError(error) ? translate(admin?.locale ?? getLastKnownDefaultLocale(), error.messageKey, error.params) : '—'
  }
}

/** A person clicked (Fetch Metadata), or the signed-in admin opened an approval: apply without a confirm step. */
async function isOneClickDecision(event: H3Event, decision: ReviewDecision): Promise<boolean> {
  if (event.method !== 'GET') return false
  if (isUserActivatedNavigation(event)) return true
  return decision.decision === 'approve' && await isAdminBrowser(event)
}

/**
 * /r/{token}: approve or reject a sign-up request from the admin's e-mail with ONE click (the token carries the
 * request and the decision; no session, no sign-in). A click or tap is recognised by the browser's Fetch Metadata,
 * so link scanners and previews that open the link change nothing. Without those headers (an old browser, a
 * scanner) a single confirm button is shown instead. POST applies the decision (that button, with a reason).
 */
export default defineEventHandler(async (event) => {
  await waitForStartup(20_000)
  const admin = await findAdministrator(getDatabase())
  const locale = admin?.locale ?? getLastKnownDefaultLocale()
  if (!['GET', 'HEAD', 'POST'].includes(event.method)) {
    setResponseHeader(event, 'allow', 'GET, POST')
    return sendPlainPage(event, buildMessagePage(locale, 405, 'admin.review.invalidTitle', 'errors.badRequest'))
  }
  try {
    await enforceRateLimit(event, { name: 'review-link', limit: event.method === 'POST' ? 20 : 60, windowMs: 10 * 60_000 })
  }
  catch {
    return sendPlainPage(event, buildMessagePage(locale, 429, 'admin.review.invalidTitle', 'admin.review.tooMany'))
  }
  const token = getRouterParam(event, 'token') ?? ''
  const decision = await readReviewDecision(token)
  if (!decision) return sendPlainPage(event, buildMessagePage(locale, 400, 'admin.review.invalidTitle', 'admin.review.invalid'))
  const applicant = await findAccountById(getDatabase(), decision.userId)
  if (!applicant || applicant.role !== 'user') return sendPlainPage(event, buildMessagePage(locale, 410, 'admin.review.doneTitle', 'admin.review.gone'))
  if (applicant.status !== 'pending') return sendPlainPage(event, buildNotPendingPage(locale, applicant))
  const isOneClick = await isOneClickDecision(event, decision)
  if (event.method !== 'POST' && !isOneClick) {
    return sendPlainPage(event, buildConfirmationPage(locale, decision.decision, applicant, token, (await getSiteSettings()).timeZone))
  }
  const origin = getRequestHeader(event, 'origin')
  if (event.method === 'POST' && origin && !isSameSiteOrigin(event, origin)) {
    return sendPlainPage(event, buildMessagePage(locale, 403, 'admin.review.invalidTitle', 'errors.origin'))
  }
  const failure = await applyDecision(event, applicant, decision, admin)
  if (failure) return sendPlainPage(event, buildMessagePage(locale, 409, 'admin.review.invalidTitle', 'admin.review.failed', { message: failure }))
  logger.info('sign-up request reviewed from the e-mail link', { decision: decision.decision, oneClick: isOneClick })
  return sendPlainPage(event, buildDonePage(locale, decision.decision, applicant.name || applicant.username))
})
