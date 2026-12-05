import { getDatabase, type Transaction } from '#server/core/database/connection'
import { ConflictError, ForbiddenError, NotFoundError } from '#server/core/errors/app-errors'
import { signOutEverywhere } from '../auth/session-service'
import { lockGiftsOfAccount } from '../gifts/gift-repository'
import { listImageIdsOfOwner } from '../images/image-repository'
import { removeImage } from '../images/image-service'
import { buildAccountRecipient } from '../mail/mail-recipients'
import { queueMail } from '../mail/mail-sender'
import { buildAccountApprovedMail, buildAccountBlockedMail, buildAccountDeletedMail, buildAccountRejectedMail, buildAccountUnblockedMail } from '../mail/messages/account-mails'
import { buildReservationReleasedMail } from '../mail/messages/gift-mails'
import { listReservationsOfOwnedGifts, type ReleasedReservation } from '../reservations/reservation-repository'
import { notifyCancelledParticipants } from '../splits/split-notifications'
import { listParticipantsAffectedBy, type CancelledParticipant } from '../splits/split-participant-repository'
import { activateAccount, approveAccount, blockAccount, deleteAccount, findAccountById, lockAccount } from '../accounts/account-repository'
import type { Account } from '../accounts/account-types'

/** Who must be told when an account leaves (blocked or deleted). */
interface AffectedPeople {
  participants: CancelledParticipant[]
  reservations: ReleasedReservation[]
}

async function collectAffectedPeople(transaction: Transaction, accountId: string): Promise<AffectedPeople> {
  await lockGiftsOfAccount(transaction, accountId)
  return {
    participants: await listParticipantsAffectedBy(transaction, accountId),
    reservations: await listReservationsOfOwnedGifts(transaction, accountId),
  }
}

async function tellReservers(reservations: ReleasedReservation[]): Promise<void> {
  for (const reservation of reservations) {
    const reserver = await findAccountById(getDatabase(), reservation.reserverId)
    if (reserver?.email) queueMail(buildReservationReleasedMail(buildAccountRecipient(reserver), reservation.giftName))
  }
}

async function tellAffectedPeople(people: AffectedPeople, accountId: string): Promise<void> {
  notifyCancelledParticipants(people.participants, accountId)
  await tellReservers(people.reservations)
}

/** @throws NotFoundError / ForbiddenError: the administrator is never a target. */
export async function findMemberAccount(accountId: string): Promise<Account> {
  const account = await findAccountById(getDatabase(), accountId)
  if (!account) throw new NotFoundError('errors.userNotFound')
  if (account.role === 'admin') throw new ForbiddenError('errors.adminImmutable')
  return account
}

export async function approveMember(member: Account): Promise<void> {
  if (member.status !== 'pending') throw new ConflictError('errors.notPending')
  await approveAccount(getDatabase(), member.id)
  queueMail(buildAccountApprovedMail(buildAccountRecipient(member), member.username))
}

/**
 * Deletes an account and everything attached. The database cancels its participations, releases its
 * reservations and those of its gifts (in-app notices), then cascades; photos are deleted from storage afterwards.
 */
export async function deleteMemberCompletely(member: Account): Promise<void> {
  const { people, imageIds } = await getDatabase().begin(async (transaction) => {
    const affected = await collectAffectedPeople(transaction, member.id)
    const imageIds = await listImageIdsOfOwner(transaction, member.id)
    await deleteAccount(transaction, member.id)
    return { people: affected, imageIds }
  })
  for (const imageId of imageIds) await removeImage(member.id, imageId)
  await tellAffectedPeople(people, member.id)
}

export async function rejectMember(member: Account, reason: string | null): Promise<void> {
  if (member.status !== 'pending') throw new ConflictError('errors.rejectOnlyPending')
  await deleteMemberCompletely(member)
  queueMail(buildAccountRejectedMail(buildAccountRecipient(member), reason))
}

/**
 * Blocking freezes the account (database): its reservations are held and released, its participations suspended,
 * its gifts hidden. Every session ends.
 */
export async function blockMember(member: Account, reason: string | null): Promise<void> {
  if (member.status === 'blocked') throw new ConflictError('errors.alreadyBlocked')
  const people = await getDatabase().begin(async (transaction) => {
    await lockAccount(transaction, member.id)
    const affected = await collectAffectedPeople(transaction, member.id)
    await blockAccount(transaction, member.id, reason)
    await signOutEverywhere(transaction, member.id)
    return affected
  })
  await tellAffectedPeople(people, member.id)
  queueMail(buildAccountBlockedMail(buildAccountRecipient(member), member.username, reason))
}

/** Unblocking takes back held reservations nobody claimed and restores shares that still fit (database). */
export async function unblockMember(member: Account): Promise<void> {
  if (member.status !== 'blocked') throw new ConflictError('errors.notBlocked')
  await activateAccount(getDatabase(), member.id)
  queueMail(buildAccountUnblockedMail(buildAccountRecipient(member), member.username))
}

/** The account's own deletion or the admin's: the person is told by e-mail (a pending request reads as rejected). */
export async function deleteMemberWithNotice(member: Account, isDeletedByAdmin: boolean): Promise<void> {
  await deleteMemberCompletely(member)
  const recipient = buildAccountRecipient(member)
  queueMail(member.status === 'pending' ? buildAccountRejectedMail(recipient, null) : buildAccountDeletedMail(recipient, member.username, isDeletedByAdmin))
}
