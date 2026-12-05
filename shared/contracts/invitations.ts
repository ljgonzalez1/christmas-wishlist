/**
 * Invitations (16.9.0): the admin allows a member to invite one person; the member writes that person's address once
 * and the e-mailed link lets them create an account that joins the family at once (no approval, address proven).
 */
export type InvitationState = 'none' | 'available' | 'sent' | 'accepted' | 'expired' | 'revoked'

export interface InvitationView {
  state: InvitationState
  email: string | null
  sentAt: string | null
  expiresAt: string | null
  acceptedAt: string | null
  /** Who joined with it (the admin's view) */
  acceptedUsername: string | null
}

/** The sign-up opened from an invitation: the ticket of the sign-up and who invites. */
export interface InvitationTicket {
  email: string
  registrationToken: string
  inviterName: string
}
