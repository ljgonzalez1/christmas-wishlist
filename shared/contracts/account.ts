import type { Address } from '../domain/address'
import type { DisplayPreferences } from '../domain/display-preferences'
import type { UserRole, UserStatus } from '../constants/statuses'
import type { LocaleCode } from '../i18n/locale-codes'
import type { CurrencyCode } from '../i18n/currencies'
import type { ExtraGift } from './spending'
import type { Gift } from './gift'

/** Sizes and tastes a member shares with the family. */
export interface GiftingProfile {
  birthdayDay: number | null
  birthdayMonth: number | null
  shirtSize: string | null
  pantsSize: string | null
  shoeSize: string | null
  likes: string | null
  dislikes: string | null
}

/**
 * Another family member, as a member sees them. `publicId` is the random handle used in URLs; the username is
 * private (only its owner and the admin know it).
 */
export interface FamilyMember extends GiftingProfile {
  id: string
  publicId: string
  /** Name, else nickname, else "#ABC123" from the public id */
  name: string
  nickname: string | null
  avatarUrl: string | null
  phone: string | null
  /** Only when the person chose to share it */
  address: Address | null
  giftCount?: number
  availableCount?: number
}

/** The signed-in person's own account. */
export interface OwnAccount extends Omit<FamilyMember, 'address'> {
  username: string
  /** null for accounts created without an e-mail */
  email: string | null
  /** Given name(s) and family name(s), as typed (the edit forms) */
  givenNames: string
  familyNames: string
  /** false while the account has no real name (name shows the #public-id fallback) */
  hasName: boolean
  role: UserRole
  status: UserStatus
  mustChangePassword: boolean
  /** The initial budget of the finances (16.6; null = not set) */
  budget: number | null
  /** Reminder stages asking for this many options or more do not apply (null = no limit) */
  maxGiftOptions: number | null
  locale: LocaleCode | null
  address: Address | null
  addressShared: boolean
  createdAt: string
  /** Display preferences synced across devices */
  displayPreferences: DisplayPreferences | null
}

export interface Impersonator {
  id: string
  username: string
  name: string
}

export interface SessionInfo {
  user: OwnAccount | null
  impersonator: Impersonator | null
  /** "Keep me signed in": false means the session ends when the last open page of the site closes */
  remember: boolean
  /** No session, but the request carried a session cookie that no longer works (it ended; 16.4) */
  ended?: boolean
}

/** Answer of a successful sign-in (`bearer` only when the client asked for bearer mode). */
export interface SignInResult {
  user: OwnAccount
  mustChangePassword: boolean
  /** First sign-in of the account: the browser opens the person's profile instead of the home page */
  isFirstSignIn: boolean
  bearer: BearerToken | null
  /** "Keep me signed in" was ticked */
  remember: boolean
  /**
   * Single-use, one-minute token: when the API answered on another host whose cookie does not reach the page's own
   * host, the page posts it to /auth/handoff there so its server rendering sees the session too. Null for API clients.
   */
  handoff: string | null
}

/** A session open on one of the person's devices. */
export interface ActiveSession {
  id: string
  current: boolean
  createdAt: string
  lastSeenAt: string
  expiresAt: string
  userAgent: string | null
  ip: string | null
  impersonation: boolean
}

/** Token handed to API clients that authenticate with a bearer header instead of the cookie. */
export interface BearerToken {
  token: string
  expiresAt: string
}

export interface ImpersonationEnd {
  /** Whether the admin's own session was restored */
  restored: boolean
}

export interface ImpersonationStart {
  bearer: BearerToken | null
}

export interface AvatarChange {
  avatarUrl: string | null
}

/** Step 1 of signing up: the code was e-mailed (always the same answer, whether the address exists or not). */
export interface RegistrationStarted {
  message: string
  ttlMinutes: number
  resendInSeconds: number
  /** Who the code comes from (the address set in .env or in the panel), so the person can look for it */
  sender: { name: string, address: string }
  /** Present only when the admin switched e-mail codes off: go straight to the profile step */
  ticket: RegistrationTicket | null
}

/** Answer while typing a username during sign-up (never lists accounts). */
export type UsernameAvailabilityStatus = 'available' | 'taken' | 'reserved' | 'invalid'

export interface UsernameAvailability {
  username: string
  status: UsernameAvailabilityStatus
}

/** Proof that the e-mail address was verified: completes the sign-up. */
export interface RegistrationTicket {
  email: string
  registrationToken: string
}

/** An e-mail change needs two links (old and new address); the second one applies it. */
export type EmailChangeProgress = 'waiting' | 'done'

export interface EmailConfirmationResult {
  progress: EmailChangeProgress
  signedOut: boolean
  message: string
}

/** Everything the app keeps about the person (amounts in minor units of the site currency). */
export interface PersonalDataExport {
  exportedAt: string
  currency: CurrencyCode
  amountsIn: 'minor-units'
  profile: OwnAccount
  gifts: Omit<Gift, 'isClaimed' | 'isWithdrawn' | 'reservation' | 'revealedGivers' | 'hiddenGivers'>[]
  extras: ExtraGift[]
}
