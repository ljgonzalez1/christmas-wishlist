import type { H3Event } from 'h3'
import { readSiteAsset } from '../site-assets/site-asset-service'
import { markImageMissing, markImagePresent } from './image-presence'
import { isPublicId, isUuid } from '#shared/text/identifiers'
import { NotFoundError } from '#server/core/errors/app-errors'
import { selectImageBucket } from '#server/modules/storage/storage-config'
import { MISSING_PHOTO_FILES } from './image-url'
import { findStoredPhoto, readPhoto } from './photo-access-service'
import { chooseServedSize } from './served-size'

/** The photo's file is not in its bucket: the "lost photo" picture, never kept by the browser (16.7.0). */
async function respondWithMissingPhoto(event: H3Event, imageId: string, role: 'profiles' | 'gifts'): Promise<Buffer> {
  markImageMissing(imageId)
  const picture = await readSiteAsset(MISSING_PHOTO_FILES[role])
  if (!picture) throw new NotFoundError()
  setResponseHeaders(event, { 'content-type': 'image/svg+xml', 'content-length': picture.data.length, 'cache-control': 'no-store', 'x-ln-photo': 'missing' })
  removeResponseHeader(event, 'etag')
  return picture.data
}

const PHOTO_FILE_PATTERN = /^([A-Za-z0-9_-]{16,64})(?:\.(16|64|128|256|512|1024))?\.webp$/
/** The copy sizes each bucket's photos have: profile photos 16 and 64 px (and 256: the photo), gift photos 64 … 1024 */
const SIDES_OF_ROLE = { profiles: [16, 64, 256, 512, 1024], gifts: [64, 128, 256, 512, 1024] } as const

/**
 * <bucket>/{owner id}/{image}.webp: a member's photo; {image}.64|128|256|512|1024.webp: one of its smaller copies
 * (profile photos .16 and .64; their .256/.512/.1024 answer with the photo itself, which is 256 px). 16.12.0: the
 * address is the file's own place in the storage and anyone who has it may download it (no session, no token: an
 * old address with "?t=…" still works, the token is ignored); the server's front proxy hands these addresses
 * straight to the storage, so the app only answers what the storage does not have: a copy not made yet (the next
 * larger copy or the photo stands in, marked so nobody keeps it: x-ln-variant: fallback, no-store), a lost file (the
 * "lost photo" picture) and the addresses of before 16.12.0 (owner's public id instead of the account id). Avatars
 * answer only in the profiles bucket and gift photos only in the gifts bucket.
 */
export async function respondWithPhoto(event: H3Event, role: 'profiles' | 'gifts'): Promise<Buffer | ''> {
  const owner = getRouterParam(event, 'owner') ?? ''
  const fileMatch = PHOTO_FILE_PATTERN.exec(getRouterParam(event, 'file') ?? '')
  const imageId = fileMatch?.[1]
  const requestedSide = fileMatch?.[2] ? Number(fileMatch[2]) : null
  const isOwnerValid = isUuid(owner) || isPublicId(owner)
  if (!isOwnerValid || !imageId || (requestedSide !== null && !(SIDES_OF_ROLE[role] as readonly number[]).includes(requestedSide))) throw new NotFoundError()
  const image = await findStoredPhoto(owner, imageId)
  if (!image || selectImageBucket(image.kind) !== role) throw new NotFoundError()
  const { side, isStandIn } = chooseServedSize(image, requestedSide)
  const etag = `"${image.sha256?.slice(0, 32) ?? image.id}${side ? `-${side}` : ''}"`
  if (isStandIn) setResponseHeader(event, 'x-ln-variant', 'fallback')
  setResponseHeaders(event, {
    // A photo never changes (a new one gets a new id): every browser and cache keeps it; a stand-in is never kept
    'cache-control': isStandIn ? 'no-store' : 'public, max-age=31536000, immutable', 'etag': etag, 'x-content-type-options': 'nosniff',
    'content-security-policy': 'default-src \'none\'; sandbox', 'cross-origin-resource-policy': 'cross-origin',
  })
  if (getRequestHeader(event, 'if-none-match') === etag) {
    setResponseStatus(event, 304)
    return ''
  }
  // A missing copy falls back to the photo; a missing photo answers with the "lost photo" picture (16.7.0)
  const data = await readPhoto(image, side) ?? (side ? await readPhoto(image, null) : null)
  if (!data) return await respondWithMissingPhoto(event, image.id, role)
  markImagePresent(image.id)
  setResponseHeaders(event, { 'content-type': 'image/webp', 'content-length': data.length })
  return data
}
