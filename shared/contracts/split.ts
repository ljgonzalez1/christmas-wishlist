import type { SplitStatus } from '../constants/statuses'
import type { CurrencyCode } from '../i18n/currencies'

export interface SplitParticipant {
  id: string
  /** Registered person, shown by photo and name (e-mail addresses never leave the server) */
  name: string
  avatarUrl: string | null
  /** Basis points (10000 = 100 %); null while pending */
  shareBasisPoints: number | null
  /** Suggested by the person who invited */
  suggestedBasisPoints: number | null
  /** Money this person covers (accepted participants only) */
  amount: number | null
  status: SplitStatus
  expiresAt: string | null
  isMe: boolean
  /** Only for the viewer's own participation */
  revealToOwner: boolean | null
}

export interface SplitShareSummary {
  name: string
  shareBasisPoints: number
}

/** What an invitee sees before answering (from the e-mailed link or the app). */
export interface SplitInvitationView {
  status: SplitStatus
  expired: boolean
  giftName: string
  giftPrice: number
  ownerName: string
  inviterName: string
  suggestedBasisPoints: number | null
  /** The share this invitee already chose (when accepted) */
  myShareBasisPoints: number | null
  /** Other accepted participants (the reserver covers whatever is left) */
  others: SplitShareSummary[]
  /** Highest share this invitee can take right now */
  maxBasisPoints: number
  expiresAt: string
  message: string | null
  currency: CurrencyCode
}

/** A pending invitation listed in the app. */
export interface PendingSplitInvitation extends SplitInvitationView {
  id: string
  giftId: string
}
