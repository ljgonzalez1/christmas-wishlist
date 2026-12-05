import { buildMemberPath } from '#shared/constants/routes'
import { listAllEntries, type DraftEntry } from '~/utils/gift-request/draft'
import { APP_EVENTS } from '~/utils/app-events'
import { isApiError } from '~/services/api/api-error'
import { useCategories } from './categories'
import { useConfirmDialog } from './confirm-dialog'
import { useGiftEditorDialog, useGiftListVersion } from './gift-dialogs'
import { useGiftRequestState } from './gift-request'
import { useGiftRequestActions } from './gift-request-actions'
import { useGiftRequestSubmission } from './gift-request-submit'
import { useI18n } from './i18n'
import { useLiveSettingsRefresh } from './live-settings'
import { useOwnPaths } from './own-paths'
import { useToast } from './toast'

/**
 * 16.14.0: the request dialog's life: opening it (from "Pedir un regalo", a photo dropped on the page, "Agregar una
 * opción" of a group or "Agregar" of a pack), leaving it (asking first when something was typed, and offering to take
 * back what a failed save already created) and saving it.
 */
export function useGiftRequestFlow() {
  const { dialog, closeGiftEditor } = useGiftEditorDialog()
  const { invalidateGiftLists } = useGiftListVersion()
  const { loadCategories } = useCategories()
  const { requestConfirmation } = useConfirmDialog()
  const refreshLiveSettings = useLiveSettingsRefresh()
  const { resolveOwnLink } = useOwnPaths()
  const { translate } = useI18n()
  const toast = useToast()
  const route = useRoute()
  const state = useGiftRequestState()
  const actions = useGiftRequestActions(state)
  const submission = useGiftRequestSubmission()
  const isOpen = computed(() => dialog.value.isOpen && !dialog.value.gift && !dialog.value.asAdmin)
  /** A photo dropped on the page: given to the first gift's photos once */
  const pendingPhoto = ref<File | null>(null)
  const isSaving = ref(false)
  const saveError = ref('')

  function open(): void {
    void refreshLiveSettings()
    void loadCategories().catch(() => undefined)
    submission.clear()
    saveError.value = ''
    state.reset()
    pendingPhoto.value = dialog.value.initialPhoto
    const preset = dialog.value.presetGroup
    if (!preset) return
    state.isPreset.value = true
    if (preset.kind === 'set') {
      state.chooseMode('addToSet')
      state.draft.setPlace = { group: preset, partId: null }
    }
    else {
      state.chooseMode('options')
      Object.assign(state.draft.options, { choice: 'existing', groupId: preset.id, total: preset.quantity, partialOk: preset.partialOk, repeat: true })
    }
    state.startAt(state.findFirstStep())
  }

  watch(isOpen, (isNow) => {
    if (isNow) open()
  }, { immediate: true })

  function hasTyped(): boolean {
    return listAllEntries(state.draft).some(entry => entry.values.name.trim() || entry.photos.length || entry.values.price !== null || entry.values.url.trim())
      || state.history.value.length > 1
  }

  function freePreviews(): void {
    for (const entry of listAllEntries(state.draft)) {
      for (const photo of entry.photos) if (photo.url.startsWith('blob:')) URL.revokeObjectURL(photo.url)
    }
  }

  function finish(): void {
    freePreviews()
    closeGiftEditor()
  }

  /** Cancel or ✕: asks before losing what was typed; after a failed save, whether to keep what was created. */
  async function leave(): Promise<void> {
    if (isSaving.value) return
    if (submission.hasCreated()) {
      const isRemoved = await requestConfirmation({ title: translate('giftRequest.partialTitle'), message: translate('giftRequest.partialMsg'), confirmLabel: translate('giftRequest.partialRemove'), isDanger: true })
      if (isRemoved) await submission.discardCreated()
      invalidateGiftLists()
      return finish()
    }
    const isDiscarded = !hasTyped() || await requestConfirmation({ title: translate('giftRequest.discardTitle'), message: translate('giftRequest.discardMsg'), confirmLabel: translate('giftRequest.discardConfirm'), isDanger: true })
    if (isDiscarded) finish()
  }

  async function announce(ownerPublicId: string, kind: string): Promise<void> {
    if (kind !== 'item' || state.draft.mode === 'pack' || state.draft.mode === 'cards') window.dispatchEvent(new Event(APP_EVENTS.giftArtPending))
    const failures = submission.readPhotoFailures()
    if (failures) toast.showError(translate('giftForm.photosPartial', { count: failures }))
    toast.showSuccess(translate('giftForm.created'))
    const ownListPath = resolveOwnLink(buildMemberPath(ownerPublicId))
    if (route.path !== ownListPath) await navigateTo(ownListPath)
  }

  /** "Pedir": every gift, then the pack's parts; a failure keeps what was created and may be retried. */
  async function submit(): Promise<void> {
    if (isSaving.value || !state.tryContinue()) return
    isSaving.value = true
    saveError.value = ''
    try {
      await refreshLiveSettings()
      const first = await submission.createAll(state.draft)
      await submission.recordRecommendations(listAllEntries(state.draft))
      invalidateGiftLists()
      await announce(first.ownerPublicId, first.kind)
      submission.clear()
      finish()
    }
    catch (error) {
      const detail = isApiError(error) ? Object.values(error.fieldErrors)[0] ?? error.message : translate('common.unknownError')
      // A refusal with nothing saved yet (the pack is being given, a limit) is said as it is: retrying would not help
      const isRefusal = isApiError(error) && error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429
      saveError.value = isRefusal && !submission.hasCreated() ? detail : translate('giftRequest.saveFailed', { message: detail })
      invalidateGiftLists()
    }
    finally {
      isSaving.value = false
    }
  }

  function consumePhoto(entry: DraftEntry): File | null {
    const isFirst = listAllEntries(state.draft)[0]?.key === entry.key
    return isFirst && !entry.photos.length ? pendingPhoto.value : null
  }

  // The dropped photo is offered once: leaving the gift's first screen drops it (kept in the gift if it was taken)
  watch(() => state.current.value.id, (_id, previous) => {
    if (previous === 'itemInfo') pendingPhoto.value = null
  })

  return { isOpen, state, actions, submission, isSaving, saveError, leave, submit, consumePhoto }
}
