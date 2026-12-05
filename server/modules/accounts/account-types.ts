import type { Address } from '#shared/domain/address'
import type { DisplayPreferences } from '#shared/domain/display-preferences'
import type { UserRole, UserStatus } from '#shared/constants/statuses'
import type { LocaleCode } from '#shared/i18n/locale-codes'

/** A person's account with profile and settings (never the password hash). */
export interface Account {
  id: string
  publicId: string
  username: string
  email: string | null
  role: UserRole
  status: UserStatus
  mustChangePassword: boolean
  passwordPolicyExempt: boolean
  tokenVersion: number
  failedLogins: number
  lockedUntil: Date | null
  createdBy: string | null
  approvedAt: Date | null
  blockedAt: Date | null
  blockReason: string | null
  adminNotes: string | null
  lastLoginAt: Date | null
  /** When a sign-in first opened the profile (null until the person really entered the app) */
  welcomedAt: Date | null
  passwordChangedAt: Date | null
  emailVerifiedAt: Date | null
  createdAt: Date
  name: string | null
  givenNames: string | null
  familyNames: string | null
  nickname: string | null
  avatarImageId: string | null
  phone: string | null
  address: Address | null
  addressShared: boolean
  birthdayDay: number | null
  birthdayMonth: number | null
  shirtSize: string | null
  pantsSize: string | null
  shoeSize: string | null
  likes: string | null
  dislikes: string | null
  locale: LocaleCode | null
  displayPreferences: DisplayPreferences | null
  maxGiftOptions: number | null
  /** The one number the member manages in the finances (16.6; null until set) */
  initialBudget: number | null
}

/** Who is looking at the data: decides visibility and signs photo URLs for that session. */
export interface Viewer {
  userId: string
  sessionId: string | null
}

/** Data of a new account (the password is already hashed). */
export interface NewAccount {
  username: string
  email: string | null
  /** The address was proven with a code */
  emailVerified: boolean
  passwordHash: string
  role: UserRole
  status: UserStatus
  mustChangePassword: boolean
  createdBy: string | null
  givenNames: string | null
  familyNames: string | null
  locale: LocaleCode | null
}

/** Profile fields a person (or the admin) can edit. */
export interface ProfileChanges {
  givenNames: string | null
  familyNames: string | null
  nickname: string | null
  phone: string | null
  address: Address | null
  addressShared: boolean
  birthdayDay: number | null
  birthdayMonth: number | null
  shirtSize: string | null
  pantsSize: string | null
  shoeSize: string | null
  likes: string | null
  dislikes: string | null
}

export interface SettingsChanges {
  locale: LocaleCode | null
  maxGiftOptions: number | null
}
