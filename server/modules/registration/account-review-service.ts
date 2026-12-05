import { ACCOUNT_REVIEW_TTL_DAYS } from '#shared/constants/limits'
import { signPurposeToken, verifyPurposeToken, type PurposeClaims } from '#server/core/security/purpose-token'
import type { Account } from '../accounts/account-types'
import { findAdminRecipient } from '../mail/mail-recipients'
import { queueMail } from '../mail/mail-sender'
import { buildNewRequestMail, type ReviewTokens, type SignUpApplicant } from '../mail/messages/account-mails'
import type { RequestOrigin } from '#server/core/http/request-origin'
import { joinPersonNames } from '#shared/text/person-names'
import { getSiteSettings } from '../settings/site-settings-service'

/**
 * Review links for sign-up requests ("Approve" / "Reject" in the admin's e-mail). Each one is good for one request
 * and one decision, while the request is pending, for a few days and in the deployment that issued it.
 */
export type ReviewDecision = PurposeClaims<'accountReview'>

async function createReviewTokens(userId: string): Promise<ReviewTokens> {
  const lifetimeSeconds = ACCOUNT_REVIEW_TTL_DAYS * 86_400
  const [approve, reject] = await Promise.all([
    signPurposeToken('accountReview', { userId, decision: 'approve' }, lifetimeSeconds),
    signPurposeToken('accountReview', { userId, decision: 'reject' }, lifetimeSeconds),
  ])
  return { approve, reject }
}

export async function readReviewDecision(token: string): Promise<ReviewDecision | null> {
  return await verifyPurposeToken(token, 'accountReview')
}

function describeApplicant(applicant: Account & { email: string }, origin: RequestOrigin): SignUpApplicant {
  const birthday = applicant.birthdayDay && applicant.birthdayMonth ? { day: applicant.birthdayDay, month: applicant.birthdayMonth } : null
  return {
    name: joinPersonNames(applicant.givenNames, applicant.familyNames) || applicant.username, givenNames: applicant.givenNames,
    familyNames: applicant.familyNames, username: applicant.username, email: applicant.email, emailVerified: applicant.emailVerifiedAt !== null,
    phone: applicant.phone, birthday, address: applicant.address, locale: applicant.locale, createdAt: applicant.createdAt,
    ip: origin.ip, userAgent: origin.userAgent,
  }
}

/** Tells the admin about a new request (everything the person gave and where it came from), with one-click buttons. */
export async function notifyAdminOfRequest(applicant: Account, origin: RequestOrigin): Promise<void> {
  const admin = await findAdminRecipient()
  if (!admin || !applicant.email) return
  const { timeZone } = await getSiteSettings()
  const tokens = await createReviewTokens(applicant.id)
  queueMail(buildNewRequestMail(admin, describeApplicant({ ...applicant, email: applicant.email }, origin), tokens, timeZone))
}
