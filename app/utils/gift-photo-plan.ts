import { MAX_GIFT_PHOTOS } from '#shared/constants/limits'
import type { Gift } from '#shared/contracts/gift'
import type { ImageUpload } from '~/services/api/multipart-body'

/** One photo in the gift form: already saved (its id) or new (the prepared file, uploaded on save). */
export interface PhotoSlot {
  /** Stable key for the list */
  key: string
  /** The saved photo's id; null until it is uploaded */
  savedId: string | null
  /** What its tile shows: the saved photo's address or the new file's local preview */
  url: string
  upload: ImageUpload | null
}

/** The two calls saving photos takes (the gift service's, given by the caller). */
export interface PhotoCalls {
  arrange(order: string[]): Promise<void>
  /** @returns the new photo's id */
  add(upload: ImageUpload): Promise<string>
}

export function readSavedSlots(gift: Gift | null): PhotoSlot[] {
  return (gift?.photos ?? []).map(photo => ({ key: photo.id, savedId: photo.id, url: photo.url, upload: null }))
}

function isSameOrder(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, position) => id === right[position])
}

/**
 * Brings the gift's saved photos (`saved`, in order) to what the form shows (`slots`): first the photos that go are
 * removed (one old photo stays while new ones are still coming, so a gift that requires a photo never has none), then
 * the new ones are uploaded one by one, then the final order is saved when it differs from the result.
 * @returns how many new photos could not be uploaded (the rest is saved)
 */
export async function saveGiftPhotos(calls: PhotoCalls, saved: readonly string[], slots: readonly PhotoSlot[]): Promise<number> {
  const hasUploads = slots.some(slot => slot.upload !== null)
  const kept = slots.flatMap(slot => (slot.savedId ? [slot.savedId] : []))
  let placeholder = kept.length === 0 && hasUploads ? saved[0] ?? null : null
  let server = placeholder ? [placeholder] : kept
  if (!isSameOrder(server, saved)) await calls.arrange(server)
  const added = new Map<string, string>()
  let failures = 0
  for (const slot of slots) {
    if (!slot.upload) continue
    // The list is full only because of the old photo kept meanwhile: it goes now
    if (placeholder && server.length >= MAX_GIFT_PHOTOS) {
      server = server.filter(id => id !== placeholder)
      await calls.arrange(server)
      placeholder = null
    }
    try {
      const id = await calls.add(slot.upload)
      added.set(slot.key, id)
      server = [...server, id]
    }
    catch {
      failures++
    }
  }
  const final = slots.flatMap((slot) => {
    const id = slot.savedId ?? added.get(slot.key)
    return id ? [id] : []
  })
  if (final.length && !isSameOrder(final, server)) await calls.arrange(final)
  return failures
}
