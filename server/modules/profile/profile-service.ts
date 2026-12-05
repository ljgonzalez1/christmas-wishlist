import { normalizeDisplayPreferences } from '#shared/domain/display-preferences'
import type { PersonalDataExport } from '#shared/contracts/account'
import type { PhotoMetadata } from '#shared/validation/photo'
import { getDatabase } from '#server/core/database/connection'
import type { UploadedFile } from '#server/core/http/multipart-form'
import { createImageId } from '#server/core/security/tokens'
import { mapToOwnAccount } from '../accounts/account-mapper'
import { assertNamesNotReserved } from '../accounts/reserved-names'
import { updateAvatar, updateDisplayPreferences, updateInitialBudget, updateProfile, updateSettings } from '../accounts/account-repository'
import type { Account, Viewer } from '../accounts/account-types'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { listOwnExtraGifts } from '../extra-gifts/extra-gift-service'
import { listGiftsForViewer } from '../gifts/gift-queries'
import { DEFAULT_GIFT_FILTER } from '../gifts/gift-types'
import { processAvatar } from '../images/image-processing'
import { assignDefaultAvatar } from '../images/default-avatar'
import { markImageInUse, type ImageSource } from '../images/image-repository'
import { removeImage, storeImage } from '../images/image-service'
import { getSiteSettings } from '../settings/site-settings-service'
import { mergeProfileChanges, mergeSettingsChanges, type ProfileEdit } from './profile-changes'
import { assertPhoneFree, rethrowPhoneConflict } from '../accounts/phone-uniqueness'

/** Profile and settings of the person (or of the member the admin edits, or at sign-up). Members keep their username; the admin changes its own separately. */
export async function updateAccountProfile(account: Account, edit: ProfileEdit): Promise<void> {
  // A member's new name or nickname may not pass for the staff or the admin (16.6; what is saved stays)
  if (account.role === 'user') {
    const pickChanged = <TKey extends 'givenNames' | 'familyNames' | 'nickname'>(key: TKey) => (edit[key] !== account[key] ? edit[key] : undefined)
    await assertNamesNotReserved({ givenNames: pickChanged('givenNames'), familyNames: pickChanged('familyNames'), nickname: pickChanged('nickname') })
  }
  const profile = mergeProfileChanges(account, edit)
  // One phone per account (16.9.0): told on the phone field, also when another save raced it
  if (profile.phone !== account.phone) await assertPhoneFree(profile.phone, account.id)
  await getDatabase().begin(async (transaction) => {
    await updateProfile(transaction, account.id, profile)
    await updateSettings(transaction, account.id, mergeSettingsChanges(account, edit))
    // "budget" is the member's initial budget (16.6: kept in the finances; asked at sign-up)
    if (account.role === 'user' && edit.budget !== undefined) await updateInitialBudget(transaction, account.id, edit.budget ?? null)
  }).catch(rethrowPhoneConflict)
}

export async function updateOwnProfile(account: Account, edit: ProfileEdit, actor: AuditActor): Promise<void> {
  await updateAccountProfile(account, edit)
  await recordAudit(actor, account.role === 'admin' ? 'admin_profile_updated' : 'profile_updated', { type: 'user', id: account.id })
}

export interface AvatarUpload {
  file: UploadedFile
  metadata: PhotoMetadata | null
  source?: ImageSource
}

/** A square profile photo; the previous one is deleted. */
export async function replaceAvatar(account: Account, upload: AvatarUpload): Promise<void> {
  const imageId = createImageId()
  await storeImage(account, { imageId, kind: 'avatar', image: await processAvatar(upload.file.data), metadata: upload.metadata, source: upload.source })
  await getDatabase().begin(async (transaction) => {
    await markImageInUse(transaction, imageId)
    await updateAvatar(transaction, account.id, imageId)
  })
  await removeImage(account.id, account.avatarImageId)
}

/** Removing one's photo puts the default picture back (an account always has one). */
export async function removeAvatar(account: Account): Promise<void> {
  await assignDefaultAvatar(account)
  await removeImage(account.id, account.avatarImageId)
}

/** Display preferences that follow the account across devices (merged over the stored ones). */
export async function saveDisplayPreferences(account: Account, changes: object): Promise<void> {
  await updateDisplayPreferences(getDatabase(), account.id, normalizeDisplayPreferences({ ...account.displayPreferences, ...changes }))
}

/** Everything a member may download about themselves (never who reserved their gifts). */
export async function exportPersonalData(account: Account, viewer: Viewer): Promise<PersonalDataExport> {
  const [gifts, extras, settings] = await Promise.all([
    listGiftsForViewer(viewer, { ...DEFAULT_GIFT_FILTER, onlyOwn: true }),
    listOwnExtraGifts(viewer),
    getSiteSettings(),
  ])
  return {
    exportedAt: new Date().toISOString(),
    currency: settings.currency,
    amountsIn: 'minor-units',
    profile: mapToOwnAccount(account, viewer),
    gifts: gifts.map(({ isClaimed: _claimed, isWithdrawn: _withdrawn, reservation: _reservation, revealedGivers: _revealed, hiddenGivers: _hidden, ...gift }) => gift),
    extras,
  }
}
