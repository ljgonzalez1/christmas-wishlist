import type { Ref } from 'vue'
import type { ImageUpload } from '~/services/api/multipart-body'
import type { PhotoSlot } from '~/utils/gift-photo-plan'
import { downloadPhotoForEditing } from '~/utils/image/photo-download'
import { isReadOnlyConnection, useConnectionState } from './connectivity'
import { useI18n } from './i18n'

/**
 * Editing a photo of the gift form (16.13.0), any of them, saved or new: a saved one is downloaded whole first; the
 * edited result takes its place (a new photo, uploaded with the form). Offline or in maintenance nothing can be
 * edited. Whether photos may change at all after the gift is saved or reserved is the admin's rule ("Photos"): the
 * form shows its photos locked otherwise, and the server checks it again.
 * 16.13.1: the photo being edited is followed by its slot's key, never by its position — the photos may be moved or
 * removed while one downloads, and the edit must land on the same photo (or nowhere if it was removed).
 */
export function useGiftPhotoEditing(slots: Ref<PhotoSlot[]>, keepPreview: (url: string) => void, createKey: () => string) {
  const { translate } = useI18n()
  const connection = useConnectionState()
  const isReadOnly = computed(() => isReadOnlyConnection(connection.value))
  const editedKey = ref<string | null>(null)
  const editedFile = ref<File | null>(null)
  const openingKey = ref<string | null>(null)
  const openError = ref('')

  function findSlot(key: string): PhotoSlot | undefined {
    return slots.value.find(slot => slot.key === key)
  }

  async function startEditing(key: string): Promise<void> {
    const slot = findSlot(key)
    if (!slot || isReadOnly.value || openingKey.value !== null) return
    openError.value = ''
    if (slot.upload) {
      editedFile.value = slot.upload.file
      editedKey.value = key
      return
    }
    openingKey.value = key
    try {
      const file = await downloadPhotoForEditing(slot.url)
      // Removed while it downloaded: nothing to edit any more
      if (!findSlot(key)) return
      editedFile.value = file
      editedKey.value = key
    }
    catch {
      openError.value = translate('crop.openFailed')
    }
    finally {
      openingKey.value = null
    }
  }

  function stopEditing(): void {
    editedKey.value = null
    editedFile.value = null
  }

  function acceptEdit(upload: ImageUpload, previewUrl: string): void {
    const position = slots.value.findIndex(slot => slot.key === editedKey.value)
    if (position < 0) return stopEditing()
    keepPreview(previewUrl)
    const next = [...slots.value]
    next[position] = { key: createKey(), savedId: null, url: previewUrl, upload }
    slots.value = next
    stopEditing()
  }

  return { isReadOnly, editedKey, editedFile, openingKey, openError, startEditing, stopEditing, acceptEdit }
}
