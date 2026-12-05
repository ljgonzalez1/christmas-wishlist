import { describe, expect, it } from 'vitest'

/** 16.13.1: the photo being edited is followed by its key, so moving or removing photos meanwhile never misplaces it. */
const globals = globalThis as Record<string, unknown>
globals.ref = (value: unknown) => ({ value })
globals.computed = (read: () => unknown) => ({
  get value() {
    return read()
  },
})
const states = new Map<string, { value: unknown }>()
globals.useState = (key: string, create: () => unknown) => states.get(key) ?? states.set(key, { value: create() }).get(key)
globals.useCookie = () => ({ value: null })
globals.useNuxtApp = () => ({ isHydrating: false })
globals.useRequestHeaders = () => ({})

interface Slot {
  key: string
  savedId: string | null
  url: string
  upload: { file: File } | null
}

let releaseDownload: (() => void) | null = null
globals.fetch = () => new Promise((resolve) => {
  releaseDownload = () => resolve(new Response(new Blob(['photo'], { type: 'image/webp' })))
})

async function openEditing(slots: { value: Slot[] }) {
  const { useGiftPhotoEditing } = await import('../../app/composables/gift-photo-editing')
  let keys = 0
  return useGiftPhotoEditing(slots as never, () => undefined, () => `new-${++keys}`)
}

const buildSavedSlot = (key: string): Slot => ({ key, savedId: key, url: `https://cdn.example.com/gifts/owner/${key}.webp`, upload: null })
const upload = { file: new File(['edited'], 'edited.webp'), metadata: null }

describe('16.13.1 editing a saved photo while the photos change', () => {
  it('photos moved during the download: the edit replaces the same photo, not the one now in its place', async () => {
    const slots = { value: [buildSavedSlot('A'), buildSavedSlot('B')] }
    const editing = await openEditing(slots)
    const opening = editing.startEditing('A')
    slots.value = [slots.value[1]!, slots.value[0]!]
    releaseDownload!()
    await opening
    editing.acceptEdit(upload as never, 'blob:edited')
    expect(slots.value.map(slot => slot.savedId)).toEqual(['B', null])
    expect(slots.value[1]!.url).toBe('blob:edited')
  })

  it('a photo removed during the download is not opened', async () => {
    const slots = { value: [buildSavedSlot('A'), buildSavedSlot('B')] }
    const editing = await openEditing(slots)
    const opening = editing.startEditing('A')
    slots.value = [slots.value[1]!]
    releaseDownload!()
    await opening
    expect(editing.editedFile.value).toBeNull()
    editing.acceptEdit(upload as never, 'blob:edited')
    expect(slots.value.map(slot => slot.savedId)).toEqual(['B'])
  })
})
