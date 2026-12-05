import type { Gift, GiftCardRequest, GiftReservation, GiftUnits, MoneyRequest } from '#shared/contracts/gift'
import { describeGroupPlace } from './gift-place'
import type { SplitParticipant } from '#shared/contracts/split'
import { canOwnersSeeClaims, type ClaimPrivacy } from '#shared/domain/claim-privacy'
import { readFieldMode, type GiftField, type GiftFieldModes } from '#shared/domain/gift-fields'
import { allocateShares, FULL_SHARE_BP } from '#shared/domain/split-shares'
import { sanitizeText } from '#shared/text/sanitize-text'
import { sanitizeUrl } from '#shared/text/url'
import { buildAnonymousName, getDisplayName, getFriendlyName } from '../accounts/account-names'
import type { Viewer } from '../accounts/account-types'
import { buildImageUrl } from '../images/image-url'
import type { ParticipantRecord } from '../splits/split-participant-repository'
import type { GiftRecord } from './gift-types'
import { isGivenForAmount, isPledgedMoney } from './gift-kind-rules'
import { buildPhotoRefs } from './gift-photo-refs'

/** What the owner may learn about who gives a reserved gift. */
export interface GiverSummary {
  revealed: string[]
  hidden: number
}

const RESERVER_KEY = '_reserver'

function cleanText(value: string | null, isMultiline = false): string | null {
  return sanitizeText(value, { multiline: isMultiline }) || null
}

function nameParticipant(record: ParticipantRecord): string {
  if (record.inviteePublicId) return getDisplayName({ publicId: record.inviteePublicId, name: record.inviteeAccountName, nickname: record.inviteeNickname })
  return cleanText(record.inviteeName) ?? buildAnonymousName('')
}

export function mapToParticipant(record: ParticipantRecord, viewer: Viewer): SplitParticipant {
  const isMe = record.inviteeUserId === viewer.userId
  return {
    id: record.id,
    name: nameParticipant(record),
    avatarUrl: record.inviteePublicId ? buildImageUrl('profiles', record.inviteePublicId, record.inviteeAvatarImageId) : null,
    shareBasisPoints: record.shareBasisPoints,
    suggestedBasisPoints: record.suggestedBasisPoints,
    amount: null,
    status: record.status,
    expiresAt: record.expiresAt.toISOString(),
    isMe,
    revealToOwner: isMe ? record.revealToOwner : null,
  }
}

/** The price split between accepted participants; whatever is left belongs to the person who reserved. */
function distributeAmounts(price: number, participants: SplitParticipant[]): { participants: SplitParticipant[], reserverBasisPoints: number, reserverAmount: number } {
  const accepted = participants.filter(participant => participant.status === 'accepted' && participant.shareBasisPoints !== null)
  try {
    const amounts = allocateShares(price, accepted.map(participant => ({ key: participant.id, basisPoints: participant.shareBasisPoints! })), RESERVER_KEY)
    const amountByKey = new Map(amounts.map(share => [share.key, share.amount]))
    return {
      participants: participants.map(participant => ({ ...participant, amount: amountByKey.get(participant.id) ?? null })),
      reserverBasisPoints: amounts[0]!.basisPoints,
      reserverAmount: amounts[0]!.amount,
    }
  }
  catch {
    // Never above 100 % (the database guarantees it); keep the reserver covering everything
    return { participants, reserverBasisPoints: FULL_SHARE_BP, reserverAmount: price }
  }
}

/**
 * What the giver's part is worth: what they say they really paid, else a card's amount (16.14.0: or what they give of
 * a pack's money or gift cards, for all its units), else the unit price times their units. Their budget and the split
 * shares count it.
 */
function computeReservationValue(record: GiftRecord): number {
  if (record.reservationPaidAmount !== null && record.reservationPaidAmount !== undefined) return record.reservationPaidAmount
  if (isGivenForAmount(record)) return record.reservationAmount ?? 0
  return (record.price ?? 0) * (record.reservationQuantity ?? 1)
}

function buildReservation(record: GiftRecord, viewer: Viewer, participants: SplitParticipant[]): GiftReservation {
  const distribution = distributeAmounts(computeReservationValue(record), participants)
  const reservedByMe = record.reserverId === viewer.userId
  return {
    reservedByMe,
    quantity: record.reservationQuantity ?? 1,
    amount: isGivenForAmount(record) ? record.reservationAmount : null,
    paidAmount: record.reservationPaidAmount ?? null,
    reserverName: record.reserverPublicId
      ? getFriendlyName({ publicId: record.reserverPublicId, name: record.reserverName, nickname: record.reserverNickname })
      : '',
    status: record.reservationStatus ?? 'reserved',
    note: cleanText(record.reservationNote, true),
    reservedAt: record.reservedAt?.toISOString() ?? '',
    participants: distribution.participants,
    reserverShareBasisPoints: distribution.reserverBasisPoints,
    reserverAmount: distribution.reserverAmount,
    freeBasisPoints: distribution.reserverBasisPoints,
    revealGiver: reservedByMe ? record.revealGiver : null,
  }
}

function canSeeReservation(record: GiftRecord, viewer: Viewer): boolean {
  return record.ownerId !== viewer.userId && record.reserverId !== null && (record.reserverId === viewer.userId || record.viewerIsContributor)
}

/**
 * Everyone but the owner sees whether nothing is left (every unit taken, the card claimed); the owner only when the
 * admin allows it. Money is never "taken" for the others (anyone may still give), so only its owner may learn that
 * someone pledged (16.14.0: a pack's money is taken with the pack, like any of its elements).
 */
function describeClaim(record: GiftRecord, viewer: Viewer, privacy: ClaimPrivacy): boolean | null {
  const isOwner = record.ownerId === viewer.userId
  const isClaimed = isPledgedMoney(record) ? isOwner && record.pledgeCount > 0 : record.reservedTotal >= record.quantity
  if (!isOwner) return isClaimed
  return canOwnersSeeClaims(privacy) ? isClaimed : null
}

/** The units in play: the gift's own, or its group's for an option (held: the viewer's, of every option). */
function describeUnits(record: GiftRecord, viewer: Viewer, privacy: ClaimPrivacy): GiftUnits {
  const isOwner = record.ownerId === viewer.userId
  return {
    quantity: record.quantity,
    partialOk: record.partialOk,
    free: isOwner && !canOwnersSeeClaims(privacy) ? null : Math.max(0, record.quantity - record.reservedTotal),
    held: isOwner ? 0 : record.heldByViewer,
  }
}

function describeGiftCard(record: GiftRecord): GiftCardRequest | null {
  return record.kind === 'giftcard' && record.amountMin !== null && record.amountMax !== null ? { min: record.amountMin, max: record.amountMax } : null
}

/** The range, the viewer's own pledge and (only when members see the claimed section) how many others pledged. */
function describeMoney(record: GiftRecord, viewer: Viewer, privacy: ClaimPrivacy): MoneyRequest | null {
  if (record.kind !== 'money' || record.amountMin === null || record.amountMax === null) return null
  const myPledge = record.viewerPledgeAmount === null
    ? null
    : { amount: record.viewerPledgeAmount, note: cleanText(record.viewerPledgeNote, true), updatedAt: record.viewerPledgedAt?.toISOString() ?? '' }
  const isOwner = record.ownerId === viewer.userId
  return {
    min: record.amountMin,
    max: record.amountMax,
    myPledge,
    otherPledges: !isOwner && privacy.showClaimedSection && isPledgedMoney(record) ? record.pledgeCount - (myPledge ? 1 : 0) : null,
  }
}

export interface GiftDisplayRules extends ClaimPrivacy {
  giftFieldModes: GiftFieldModes
}

/** Fields the admin hid for this kind are not shown (their values are kept for when the field comes back). */
function showField<TValue>(rules: GiftDisplayRules, record: GiftRecord, field: GiftField, value: TValue | null): TValue | null {
  return readFieldMode(rules.giftFieldModes, record.kind, field) === 'off' ? null : value
}

/** An item's own photo, unless the admin hid photos (money and gift cards always keep their fixed picture). */
function showPhoto(rules: GiftDisplayRules, record: GiftRecord): string | null {
  return record.kind === 'item' && readFieldMode(rules.giftFieldModes, 'item', 'photo') === 'off' ? null : record.photoId
}

export function mapToGift(record: GiftRecord, viewer: Viewer, participants: SplitParticipant[], givers: GiverSummary | null, rules: GiftDisplayRules): Gift {
  const isOwner = record.ownerId === viewer.userId
  const ownerName = getDisplayName({ publicId: record.ownerPublicId, name: record.ownerName, nickname: record.ownerNickname })
  const privacy = rules
  const isLinkShown = readFieldMode(rules.giftFieldModes, record.kind, 'link') !== 'off'
  return {
    id: record.id,
    kind: record.kind,
    money: describeMoney(record, viewer, privacy),
    giftCard: describeGiftCard(record),
    units: describeUnits(record, viewer, privacy),
    ...describeGroupPlace(record), // group, the owner's order of its options (16.6.1), a set's part (16.8.0)
    ownerId: record.ownerId,
    ownerPublicId: record.ownerPublicId,
    ownerName,
    name: showField(rules, record, 'name', cleanText(record.name)),
    price: showField(rules, record, 'price', record.price),
    salePrice: isLinkShown && record.url ? showField(rules, record, 'price', record.salePrice) : null,
    url: record.url && isLinkShown ? sanitizeUrl(record.url) : null,
    // An item's shop belongs to its "link"; a gift card's company is a field of its own
    store: record.kind === 'giftcard' ? showField(rules, record, 'store', cleanText(record.store)) : isLinkShown ? cleanText(record.store) : null,
    altUrl: record.altUrl && isLinkShown ? sanitizeUrl(record.altUrl) : null,
    altStore: isLinkShown ? cleanText(record.altStore) : null,
    notes: showField(rules, record, 'notes', cleanText(record.notes, true)),
    variant: showField(rules, record, 'variant', cleanText(record.variant)),
    priority: record.priority,
    categoryId: showField(rules, record, 'category', record.categoryId),
    secondhandOk: record.secondhandOk,
    photoUrl: buildImageUrl('gifts', record.ownerPublicId, showPhoto(rules, record)),
    photos: buildPhotoRefs(record, showPhoto(rules, record)),
    received: record.received,
    recommendationsSeen: isOwner && record.recommendationsSeenAt !== null,
    isClaimed: describeClaim(record, viewer, privacy),
    isWithdrawn: !isOwner && record.withdrawnAt !== null,
    revealedGivers: isOwner ? givers?.revealed ?? [] : [],
    hiddenGivers: isOwner ? givers?.hidden ?? 0 : 0,
    reservation: canSeeReservation(record, viewer) ? buildReservation(record, viewer, participants) : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  }
}
