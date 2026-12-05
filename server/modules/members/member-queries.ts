import type { FamilyMember, OwnAccount } from '#shared/contracts/account'
import type { MemberPage } from '#shared/contracts/gift'
import { getDatabase } from '#server/core/database/connection'
import { NotFoundError } from '#server/core/errors/app-errors'
import { mapToFamilyMember, mapToOwnAccount } from '../accounts/account-mapper'
import { findAccountByPublicId, listActiveMembers } from '../accounts/account-repository'
import type { Viewer } from '../accounts/account-types'
import { listGiftsForViewer } from '../gifts/gift-queries'
import { countGiftsByOwner } from '../gifts/gift-repository'
import { DEFAULT_GIFT_FILTER } from '../gifts/gift-types'

/** The family (active members, never the admin) with how many gifts each one still has available. */
export async function listFamily(viewer: Viewer): Promise<FamilyMember[]> {
  const [members, counts] = await Promise.all([listActiveMembers(getDatabase()), countGiftsByOwner(getDatabase(), viewer.userId)])
  return members.map((member) => {
    const count = counts.get(member.id)
    return mapToFamilyMember(member, viewer, member.id === viewer.userId ? null : { giftCount: count?.total ?? 0, availableCount: count?.available ?? 0 })
  })
}

/** A member's page by public id (usernames are private and never travel in URLs). */
export async function getMemberPage(viewer: Viewer, publicId: string): Promise<MemberPage<FamilyMember | OwnAccount>> {
  const member = await findAccountByPublicId(getDatabase(), publicId)
  if (!member || member.status !== 'active' || member.role !== 'user') throw new NotFoundError('errors.personNotFound')
  const isMe = member.id === viewer.userId
  const gifts = await listGiftsForViewer(viewer, { ...DEFAULT_GIFT_FILTER, ownerId: member.id, includeReceived: isMe })
  return { user: isMe ? mapToOwnAccount(member, viewer) : mapToFamilyMember(member, viewer), isMe, gifts }
}
