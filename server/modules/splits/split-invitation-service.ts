import { MAX_SPLIT_PARTICIPANTS } from '#shared/constants/limits'
import { computeSplitExpiry } from '#shared/domain/split-expiry'
import type { LocaleCode } from '#shared/i18n/locale-codes'
import type { SplitInvitationRequest } from '#shared/validation/split'
import { getDatabase, type Transaction } from '#server/core/database/connection'
import { ConflictError, NotFoundError, UnprocessableContentError } from '#server/core/errors/app-errors'
import { isUniqueViolation } from '#server/core/errors/database-errors'
import { createRandomToken, hashToken } from '#server/core/security/tokens'
import { getDisplayName, getFriendlyName } from '../accounts/account-names'
import type { Account } from '../accounts/account-types'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { findGift, lockGift } from '../gifts/gift-repository'
import { isGivenForAmount } from '../gifts/gift-kind-rules'
import type { GiftRecord } from '../gifts/gift-types'
import { buildAddressRecipient, selectMailLocale } from '../mail/mail-recipients'
import { queueMail } from '../mail/mail-sender'
import { buildSplitInvitationMail } from '../mail/messages/gift-mails'
import { insertInvitationNotification } from '../notifications/notification-repository'
import { getSiteSettings } from '../settings/site-settings-service'
import { resolveInvitees, type ResolvedInvitee } from './split-invitees'
import { countOpenInvitations, insertInvitation } from './split-repository'

/** An invitation just stored, with the secret token only its e-mail carries. */
interface IssuedInvitation {
  invitee: ResolvedInvitee
  token: string
  locale: LocaleCode
}

/** A gift that can be split: the inviter's part has a value to divide (price × their units, or the card's amount). */
type PricedGift = GiftRecord & { price: number }

async function findReservedGift(giftId: string, inviterId: string): Promise<PricedGift> {
  const gift = await findGift(getDatabase(), giftId, inviterId)
  if (!gift || gift.reserverId !== inviterId) throw new NotFoundError('errors.reserveFirst')
  if (gift.withdrawnAt) throw new ConflictError('errors.giftWithdrawn')
  const value = isGivenForAmount(gift) ? gift.reservationAmount : gift.price === null ? null : gift.price * (gift.reservationQuantity ?? 1)
  if (value === null || value === 0) throw new UnprocessableContentError('errors.splitNeedsPrice')
  return { ...gift, price: value }
}

/** One sending of invitations: the gift, who invites, what they asked for and when the invitations expire (16.13.1). */
interface InvitationRound {
  gift: PricedGift
  inviter: Account
  request: SplitInvitationRequest
  expiresAt: Date
}

async function storeInvitation(transaction: Transaction, { gift, inviter, request, expiresAt }: InvitationRound, invitee: ResolvedInvitee): Promise<IssuedInvitation> {
  const token = createRandomToken()
  const locale = selectMailLocale(invitee.account ?? inviter)
  const invitationId = crypto.randomUUID()
  await insertInvitation(transaction, {
    id: invitationId, giftId: gift.id, inviterId: inviter.id, inviteeUserId: invitee.account?.id ?? null, inviteeEmail: invitee.email,
    inviteeName: invitee.account?.name ?? null, inviteeLocale: locale, suggestedBasisPoints: request.suggestedBasisPoints ?? null,
    message: request.message ?? null, tokenHash: hashToken(token), expiresAt,
  })
  // Members also see it in the app (the only way for accounts without e-mail)
  if (invitee.account) await insertInvitationNotification(transaction, invitee.account.id, invitationId, gift.name ?? '')
  return { invitee, token, locale }
}

async function storeInvitations(round: InvitationRound, invitees: ResolvedInvitee[]): Promise<IssuedInvitation[]> {
  const { gift, inviter } = round
  try {
    return await getDatabase().begin(async (transaction) => {
      await lockGift(transaction, gift.id)
      if (await countOpenInvitations(transaction, gift.id, inviter.id) + invitees.length > MAX_SPLIT_PARTICIPANTS) {
        throw new UnprocessableContentError('errors.splitMax', { max: MAX_SPLIT_PARTICIPANTS })
      }
      const issued: IssuedInvitation[] = []
      for (const invitee of invitees) issued.push(await storeInvitation(transaction, round, invitee))
      return issued
    })
  }
  catch (error) {
    if (isUniqueViolation(error)) throw new ConflictError('errors.splitDuplicate')
    throw error
  }
}

async function sendInvitationMails({ gift, inviter, request, expiresAt }: InvitationRound, issued: IssuedInvitation[]): Promise<void> {
  const settings = await getSiteSettings()
  const ownerName = getDisplayName({ publicId: gift.ownerPublicId, name: gift.ownerName, nickname: gift.ownerNickname })
  for (const invitation of issued) {
    if (!invitation.invitee.email) continue
    const recipient = buildAddressRecipient(invitation.invitee.email, invitation.invitee.account?.name ?? null, invitation.locale, invitation.invitee.account?.id ?? null)
    queueMail(buildSplitInvitationMail(recipient, {
      inviterName: getFriendlyName(inviter), ownerName, giftName: gift.name ?? '', price: gift.price,
      suggestedBasisPoints: request.suggestedBasisPoints ?? null, message: request.message ?? null, token: invitation.token,
      currency: settings.currency, expiresAt, timeZone: settings.timeZone,
    }))
  }
}

/**
 * Invites family members (by public id) or anyone (by e-mail) to share a gift the inviter reserved. Invitations
 * expire after the chosen days, never after 26 December in the site's time zone.
 */
export async function inviteToSplit(inviter: Account, giftId: string, request: SplitInvitationRequest, actor: AuditActor): Promise<void> {
  const gift = await findReservedGift(giftId, inviter.id)
  const invitees = await resolveInvitees(request.invitees, { inviterId: inviter.id, ownerId: gift.ownerId })
  const { timeZone } = await getSiteSettings()
  const expiresAt = computeSplitExpiry(Date.now(), request.expiresInDays, timeZone)
  const round: InvitationRound = { gift, inviter, request, expiresAt }
  const issued = await storeInvitations(round, invitees)
  await sendInvitationMails(round, issued)
  await recordAudit(actor, 'split_invited', { type: 'gift', id: gift.id }, { count: issued.length, expiresInDays: request.expiresInDays })
}
