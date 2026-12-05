import { isImageId, isPublicId } from '#shared/text/identifiers'
import { buildStoredFileUrl } from '../storage/file-addresses'
import { PHOTO_PREVIEW_MARK } from '#shared/media/photo-tiers'
import { isImageMissing } from './image-presence'
import { findOwnerId } from './owner-ids'
import { findPhotoPreview } from './photo-previews'

/**
 * Photo URLs (16.12.0): {file entry}/{bucket}/{owner account id}/{image id}.webp, the file's own place in the storage,
 * with no token: anyone who has the address may download it, and the server's front proxy (docker/app/nginx.conf)
 * hands it straight to the storage, without going through the app. Until 16.11.2 the owner was written as its
 * public id and a token bound to the viewer's session was added (?t=…): those addresses keep working (the app
 * answers them; the token is no longer checked).
 */

/** What a lost photo is shown as (site files, 16.7.0) */
export const MISSING_PHOTO_FILES = { gifts: 'gift-missing.svg', profiles: 'avatar-missing.svg' } as const

/**
 * The plain address of a member's photo (avatar: profiles bucket, gift photo: gifts), null without photo — what the
 * offline copies are listed by. 16.13.1: the session no longer takes part (public addresses since 16.12.0).
 */
export function buildImageFileUrl(role: 'profiles' | 'gifts', ownerPublicId: string, imageId: string | null): string | null {
  if (!imageId || !isImageId(imageId) || !isPublicId(ownerPublicId)) return null
  // Its file is known to be missing (16.7.0): the "lost photo" picture, never an address that would fail
  if (isImageMissing(imageId)) return buildStoredFileUrl('assets', MISSING_PHOTO_FILES[role], 'page')
  // An owner not known yet (an account created a moment ago): the address of before, which the app answers
  const folder = findOwnerId(ownerPublicId) ?? ownerPublicId
  return buildStoredFileUrl(role, `${folder}/${imageId}.webp`, 'page')
}

/**
 * The address pages show. 16.11.2: a gift photo's address carries its tiny preview after "#lp=" (a fragment: never
 * sent to any server); the page shows it at once, before any size is downloaded.
 */
export function buildImageUrl(role: 'profiles' | 'gifts', ownerPublicId: string, imageId: string | null): string | null {
  const url = buildImageFileUrl(role, ownerPublicId, imageId)
  const preview = url && imageId && role === 'gifts' && !isImageMissing(imageId) ? findPhotoPreview(imageId) : null
  return preview ? `${url}${PHOTO_PREVIEW_MARK}${preview}` : url
}

/** The absolute public URL of a file of the app bucket (a copy of the log: "_logs/<uuid>.log"), for any page. */
export function buildAppFileUrl(key: string): string {
  return buildStoredFileUrl('app', key, 'absolute')
}
