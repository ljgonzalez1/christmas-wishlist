import type { Gift } from '#shared/contracts/gift'
import type { GiftKind } from '#shared/constants/statuses'
import { createRequestKey } from '#shared/http/request-key'
import { buildMemberPath } from '#shared/constants/routes'
import type { GiftField } from '#shared/domain/gift-fields'
import { createEmptyGiftForm, readGiftFormValues, switchGiftKind, type GiftFormValues } from '~/utils/gift-form-values'
import type { GiftCreateRequest, GiftUpdateRequest } from '~/services/family/gift-service'
import { buildGiftEditLocks } from '~/utils/gift-edit-locks'
import { readSavedSlots, saveGiftPhotos, type PhotoCalls, type PhotoSlot } from '~/utils/gift-photo-plan'
import { useSchemaForm } from './schema-form'
import { useGiftFormChecks } from './gift-form-checks'
import { useGiftEditorDialog, useGiftListVersion } from './gift-dialogs'
import { useI18n } from './i18n'
import { useLiveSettingsRefresh } from './live-settings'
import { useOwnPaths } from './own-paths'
import { useSiteSettings } from './site-settings'
import { useAdminGiftService, useGiftService } from './services'
import { useToast } from './toast'
import { APP_EVENTS } from '~/utils/app-events'

/** The create/edit gift form: values, shared validation (the server repeats it) and saving. */
export function useGiftForm() {
  const { dialog, closeGiftEditor } = useGiftEditorDialog()
  const { invalidateGiftLists } = useGiftListVersion()
  const giftService = useGiftService()
  const adminGiftService = useAdminGiftService()
  const toast = useToast()
  const route = useRoute()
  const { resolveOwnLink } = useOwnPaths()
  const { translate } = useI18n()
  const settings = useSiteSettings()
  const refreshLiveSettings = useLiveSettingsRefresh()
  const { errors, isSaving, submitPrepared } = useSchemaForm()
  const values = reactive<GiftFormValues>(createEmptyGiftForm('item', settings.value))
  /** The item's photos as the form shows them, the main one first (saved ones and new ones to upload) */
  const photos = ref<PhotoSlot[]>([])
  const editedGift = computed(() => dialog.value.gift)
  /** The admin edits a member's gift for them (16.6): every field, none of the members' locks */
  const isAdminEdit = computed(() => dialog.value.asAdmin)
  /** 16.9.0: the recommended fields left empty, waiting for the owner's answer (keep it so, or go back) */
  const recommendationPrompt = ref<{ fields: GiftField[], answer: (keep: boolean) => void } | null>(null)
  /** 16.10.3: one save at a time, from the first click (a double click or Enter + click never sends two) */
  let isSubmitting = false
  /** 16.10.3: the same new gift sent again (an answer lost on the way) keeps its key: the server creates it once */
  const creationKeys = new Map<string, string>()
  const { validateGiftForm, listRecommendationGap } = useGiftFormChecks({ values, photos, editedGift, isAdminEdit, errors })

  /** Opening the form reads the field rules again (the admin may have changed them since the page loaded). */
  function resetGiftForm(): void {
    // A question left open when the form was closed ends as "go back" (its save never happens)
    recommendationPrompt.value?.answer(false)
    void refreshLiveSettings()
    errors.clearErrors()
    photos.value = readSavedSlots(editedGift.value)
    Object.assign(values, editedGift.value ? readGiftFormValues(editedGift.value) : createEmptyGiftForm('item', settings.value, dialog.value.presetGroup))
    creationKeys.clear()
  }

  /** The key of this exact gift (same fields, same main photo) for as long as the form stays open. */
  function readCreationKey(request: GiftCreateRequest, main: PhotoSlot | undefined): string {
    const photo = main?.upload?.file
    const signature = `${JSON.stringify(request)}|${photo ? `${photo.name}:${photo.size}:${photo.lastModified}` : ''}`
    const known = creationKeys.get(signature)
    if (known) return known
    const key = createRequestKey()
    creationKeys.set(signature, key)
    return key
  }

  /** The kind is chosen when creating: the range restarts with that kind's defaults. */
  function chooseGiftKind(kind: GiftKind): void {
    if (editedGift.value || dialog.value.presetGroup || kind === values.kind) return
    Object.assign(values, switchGiftKind(values, kind, settings.value))
    errors.clearErrors()
  }

  function buildPhotoCalls(giftId: string): PhotoCalls {
    if (isAdminEdit.value) {
      return {
        arrange: async (order) => { await adminGiftService.sortGiftPhotos(giftId, order) },
        add: async upload => (await adminGiftService.addGiftPhoto(giftId, upload)).photoId,
      }
    }
    return {
      arrange: async (order) => { await giftService.sortGiftPhotos(giftId, order) },
      add: async upload => (await giftService.addGiftPhoto(giftId, upload)).photoId,
    }
  }

  /** The item's photos as the form leaves them (an item only; nothing sent when they did not change). */
  async function writePhotoSlots(gift: Gift, slots: PhotoSlot[]): Promise<void> {
    const saved = gift.photos.map(entry => entry.id)
    const isUnchanged = slots.length === saved.length && slots.every((slot, index) => slot.savedId === saved[index])
    if (gift.kind !== 'item' || isUnchanged) return
    const failures = await saveGiftPhotos(buildPhotoCalls(gift.id), saved, slots)
    if (failures) toast.showError(translate('giftForm.photosPartial', { count: failures }))
  }

  /** An edited gift's photos: untouched while the admin's rules lock them (16.13.1: no `isNewGift` flag any more). */
  async function savePhotoChanges(gift: Gift, slots: PhotoSlot[]): Promise<void> {
    if (!isAdminEdit.value && buildGiftEditLocks(settings.value, gift).photos === true) return
    await writePhotoSlots(gift, slots)
  }

  async function saveEditedGift(gift: Gift, changes: GiftUpdateRequest): Promise<void> {
    if (Object.keys(changes).length) await (isAdminEdit.value ? adminGiftService.updateGift(gift.id, changes) : giftService.updateGift(gift.id, changes))
    await savePhotoChanges(gift, photos.value)
    if (gift.kind === 'giftcard' && 'url' in changes) window.dispatchEvent(new Event(APP_EVENTS.giftArtPending))
    toast.showSuccess(translate('giftForm.updated'))
  }

  /** Creates the gift with its main photo, then its other photos (they are part of creating it: never locked). */
  async function createGiftWithPhotos(request: GiftCreateRequest, slots: PhotoSlot[]): Promise<Gift> {
    const [main, ...more] = request.kind === 'money' || request.kind === 'giftcard' ? [] : slots
    const created = await giftService.createGift(request, main?.upload ?? null, readCreationKey(request, main))
    const mainId = created.photos[0]?.id ?? null
    if (main && more.length) await writePhotoSlots(created, [{ ...main, savedId: mainId, upload: mainId ? null : main.upload }, ...more])
    return created
  }

  /** What the person sees after creating: its picture being drawn, the message, and the owner's list (unless shown). */
  async function announceNewGift(created: Gift): Promise<void> {
    if (created.kind !== 'item') window.dispatchEvent(new Event(APP_EVENTS.giftArtPending))
    toast.showSuccess(translate('giftForm.created'))
    const ownListPath = resolveOwnLink(buildMemberPath(created.ownerPublicId))
    if (route.path !== ownListPath) await navigateTo(ownListPath)
  }

  async function saveNewGift(request: GiftCreateRequest, slots: PhotoSlot[]): Promise<Gift> {
    const created = await createGiftWithPhotos(request, slots)
    await announceNewGift(created)
    return created
  }

  function askRecommendations(fields: GiftField[]): Promise<boolean> {
    return new Promise((resolve) => {
      recommendationPrompt.value = { fields, answer: (keep) => {
        recommendationPrompt.value = null
        resolve(keep)
      } }
    })
  }

  async function submitGiftForm(): Promise<void> {
    if (isSubmitting || isSaving.value) return
    isSubmitting = true
    try {
      await refreshLiveSettings()
      const request = validateGiftForm()
      if (!request) return
      const gap = listRecommendationGap()
      if (gap.length && !(await askRecommendations(gap))) return
      await submitPrepared(async () => {
        const gift = editedGift.value
        if (gift) await saveEditedGift(gift, request)
        const saved = gift ?? await saveNewGift(request as GiftCreateRequest, photos.value)
        if (gap.length) await giftService.markRecommendationsSeen(saved.id, gap).catch(() => undefined)
        invalidateGiftLists()
        closeGiftEditor()
      })
    }
    finally {
      isSubmitting = false
    }
  }

  return { dialog, values, photos, isSaving, editedGift, isAdminEdit, errors, recommendationPrompt, resetGiftForm, chooseGiftKind, submitGiftForm, closeGiftEditor }
}
