import type { Gift } from '#shared/contracts/gift'
import { canOwnersSeeClaims, type ClaimPrivacy } from '#shared/domain/claim-privacy'
import type { SplitParticipant } from '#shared/contracts/split'
import { getDatabase } from '#server/core/database/connection'
import { NotFoundError } from '#server/core/errors/app-errors'
import { getFriendlyName } from '../accounts/account-names'
import type { Viewer } from '../accounts/account-types'
import type { GiftListQuery } from '#shared/validation/gift'
import { findAccountByPublicId } from '../accounts/account-repository'
import { getSiteSettings } from '../settings/site-settings-service'
import { listGivers, listVisibleParticipants, type GiverRecord } from '../splits/split-participant-repository'
import { mapToGift, mapToParticipant, type GiverSummary } from './gift-mapper'
import { findGift, findVisibleGift, listVisibleGifts } from './gift-repository'
import { DEFAULT_GIFT_FILTER, type GiftFilter, type GiftRecord } from './gift-types'

function isSharedWithViewer(record: GiftRecord, viewer: Viewer): boolean {
  return record.ownerId !== viewer.userId && (record.reserverId === viewer.userId || record.viewerIsContributor)
}

async function groupParticipants(records: GiftRecord[], viewer: Viewer): Promise<Map<string, SplitParticipant[]>> {
  const giftIds = records.filter(record => isSharedWithViewer(record, viewer)).map(record => record.id)
  const grouped = new Map<string, SplitParticipant[]>()
  for (const participant of await listVisibleParticipants(getDatabase(), giftIds, viewer.userId)) {
    grouped.set(participant.giftId, [...(grouped.get(participant.giftId) ?? []), mapToParticipant(participant, viewer)])
  }
  return grouped
}

function isGiverNamed(giver: GiverRecord, privacy: ClaimPrivacy): boolean {
  return privacy.ownersSeeGivers || (privacy.allowGiverReveal && giver.revealed)
}

/** Names the owner may see; the count of the others only when owners may know which gifts are claimed. */
function summarizeGivers(givers: GiverRecord[], privacy: ClaimPrivacy): Map<string, GiverSummary> {
  const summaries = new Map<string, GiverSummary>()
  const isCountShown = canOwnersSeeClaims(privacy)
  for (const giver of givers) {
    const summary = summaries.get(giver.giftId) ?? { revealed: [], hidden: 0 }
    if (isGiverNamed(giver, privacy)) summary.revealed.push(getFriendlyName(giver))
    else if (isCountShown) summary.hidden++
    summaries.set(giver.giftId, summary)
  }
  return summaries
}

async function groupGivers(records: GiftRecord[], viewer: Viewer, privacy: ClaimPrivacy): Promise<Map<string, GiverSummary>> {
  const giftIds = records.filter(record => record.ownerId === viewer.userId && (record.optionReservedTotal > 0 || record.pledgeCount > 0)).map(record => record.id)
  if (giftIds.length === 0) return new Map()
  return summarizeGivers(await listGivers(getDatabase(), giftIds), privacy)
}

async function assembleGifts(records: GiftRecord[], viewer: Viewer): Promise<Gift[]> {
  const privacy = await getSiteSettings()
  const [participants, givers] = await Promise.all([groupParticipants(records, viewer), groupGivers(records, viewer, privacy)])
  return records.map(record => mapToGift(record, viewer, participants.get(record.id) ?? [], givers.get(record.id) ?? null, privacy))
}

/** Other people's gifts someone else claimed are left out unless the admin shows the claimed section. */
export async function listGiftsForViewer(viewer: Viewer, filter: GiftFilter): Promise<Gift[]> {
  const { showClaimedSection } = await getSiteSettings()
  return await assembleGifts(await listVisibleGifts(getDatabase(), viewer.userId, { ...filter, hideClaimedByOthers: !showClaimedSection }), viewer)
}

/** @throws NotFoundError when the gift does not exist or the viewer may not see it. */
export async function getGiftForViewer(viewer: Viewer, giftId: string): Promise<Gift> {
  const record = await findVisibleGift(getDatabase(), viewer.userId, giftId)
  if (!record) throw new NotFoundError('errors.giftNotFound')
  const [gift] = await assembleGifts([record], viewer)
  return gift!
}

/**
 * Any gift of an active member as `viewer` would see it, whatever its state (the admin's preview, 16.6: as its owner,
 * or as somebody who could give it). @throws NotFoundError when it does not exist or its owner is not active.
 */
export async function getAnyGiftAs(viewer: Viewer, giftId: string): Promise<Gift> {
  const record = await findGift(getDatabase(), giftId, viewer.userId)
  if (!record) throw new NotFoundError('errors.giftNotFound')
  const [gift] = await assembleGifts([record], viewer)
  return gift!
}

/** The family's gifts as the list page asks for them (an unknown owner simply lists nothing). */
export async function searchGifts(viewer: Viewer, query: GiftListQuery): Promise<Gift[]> {
  const owner = query.owner ? await findAccountByPublicId(getDatabase(), query.owner) : null
  if (query.owner && (!owner || owner.status !== 'active' || owner.role !== 'user')) return []
  return await listGiftsForViewer(viewer, {
    ...DEFAULT_GIFT_FILTER,
    ownerId: owner?.id ?? null,
    groupId: query.group ?? null,
    onlyOwn: query.scope === 'mine',
    onlyOthers: query.scope === 'others' && !owner,
    search: query.search ?? null,
    categoryId: query.categoryId ?? null,
    maxPrice: query.maxPrice ?? null,
    includeReceived: owner?.id === viewer.userId || query.scope === 'mine',
    sort: query.sort,
  })
}
