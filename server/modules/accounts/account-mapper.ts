import type { AdminAccountView } from '#shared/contracts/admin'
import type { FamilyMember, OwnAccount } from '#shared/contracts/account'
import { sanitizeEmail } from '#shared/text/email'
import { sanitizeText } from '#shared/text/sanitize-text'
import { sanitizeUsername } from '#shared/text/username'
import { buildImageUrl } from '../images/image-url'
import { getDisplayName } from './account-names'
import type { Account, Viewer } from './account-types'

/** Gift counts shown next to a member in the family list. */
export interface MemberGiftCounts {
  giftCount: number
  availableCount: number
}

function cleanLine(value: string | null): string | null {
  return sanitizeText(value) || null
}

function cleanMultiline(value: string | null): string | null {
  return sanitizeText(value, { multiline: true }) || null
}

function formatDate(value: Date | null): string | null {
  return value ? value.toISOString() : null
}

/** A member as another member sees them: no e-mail or account data; the address only when shared. */
export function mapToFamilyMember(account: Account, viewer: Viewer, counts: MemberGiftCounts | null = null): FamilyMember {
  return {
    id: account.id,
    publicId: account.publicId,
    name: getDisplayName(account),
    nickname: cleanLine(account.nickname),
    avatarUrl: buildImageUrl('profiles', account.publicId, account.avatarImageId),
    phone: account.phone,
    address: account.addressShared ? account.address : null,
    birthdayDay: account.birthdayDay,
    birthdayMonth: account.birthdayMonth,
    shirtSize: cleanLine(account.shirtSize),
    pantsSize: cleanLine(account.pantsSize),
    shoeSize: cleanLine(account.shoeSize),
    likes: cleanMultiline(account.likes),
    dislikes: cleanMultiline(account.dislikes),
    ...(counts ?? {}),
  }
}

/** The person's own account (or the one the admin edits). */
export function mapToOwnAccount(account: Account, viewer: Viewer): OwnAccount {
  return {
    ...mapToFamilyMember(account, viewer),
    username: sanitizeUsername(account.username),
    email: account.email ? sanitizeEmail(account.email) : null,
    hasName: Boolean(cleanLine(account.name)),
    givenNames: cleanLine(account.givenNames) ?? '',
    familyNames: cleanLine(account.familyNames) ?? '',
    role: account.role,
    status: account.status,
    mustChangePassword: account.mustChangePassword,
    budget: account.initialBudget,
    maxGiftOptions: account.maxGiftOptions,
    locale: account.locale,
    address: account.address,
    addressShared: account.addressShared,
    createdAt: account.createdAt.toISOString(),
    displayPreferences: account.displayPreferences,
  }
}

export function mapToAdminAccountView(account: Account, viewer: Viewer, giftCount: number): AdminAccountView {
  return {
    ...mapToOwnAccount(account, viewer),
    createdByAdmin: account.createdBy !== null,
    blockedAt: formatDate(account.blockedAt),
    blockReason: cleanMultiline(account.blockReason),
    adminNotes: cleanMultiline(account.adminNotes),
    approvedAt: formatDate(account.approvedAt),
    lastLoginAt: formatDate(account.lastLoginAt),
    lockedUntil: formatDate(account.lockedUntil),
    failedLogins: account.failedLogins,
    giftCount,
  }
}
