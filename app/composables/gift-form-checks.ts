import type { ComputedRef, Ref } from 'vue'
import type { Gift } from '#shared/contracts/gift'
import type { PublicSettings } from '#shared/contracts/settings'
import { describeGiftPresence, GIFT_FIELD_INPUTS, listMissingGiftFields, listMissingRecommendedFields, listTouchedGiftFields, readFieldMode, type GiftField } from '#shared/domain/gift-fields'
import { giftCreateSchema, giftUpdateSchema } from '#shared/validation/gift'
import type { GiftCreateRequest, GiftUpdateRequest } from '~/services/family/gift-service'
import { buildGiftEditLocks, dropLockedChanges } from '~/utils/gift-edit-locks'
import { buildSubmittedValues, computeGiftChanges, type GiftFormValues } from '~/utils/gift-form-values'
import type { PhotoSlot } from '~/utils/gift-photo-plan'
import type { useFormErrors } from './form-errors'
import { useI18n } from './i18n'
import { useSiteSettings } from './site-settings'

/**
 * The gift form's checks (16.13.1: split out of gift-form.ts). What the form would send is worked out without
 * showing anything (prepareGiftRequest); showing what is wrong is a separate step.
 */
export interface GiftFormState {
  values: GiftFormValues
  photos: Ref<PhotoSlot[]>
  editedGift: ComputedRef<Gift | null>
  isAdminEdit: ComputedRef<boolean>
  errors: ReturnType<typeof useFormErrors>
}

/** The request this form would send (only the changed fields when editing; locked ones dropped) and its parsing. */
export function prepareGiftRequest(values: GiftFormValues, settings: PublicSettings, gift: Gift | null, isAdminEdit: boolean) {
  const prepared = buildSubmittedValues(values, settings)
  // Locked fields cannot be touched in the form: what is left of them was derived by the form itself
  const locks = isAdminEdit ? {} : buildGiftEditLocks(settings, gift)
  const submitted = gift ? dropLockedChanges(computeGiftChanges(gift, prepared, settings), locks) : prepared
  const parsed = (gift ? giftUpdateSchema : giftCreateSchema).safeParse(submitted)
  return { parsed, changedKeys: gift ? Object.keys(submitted) : null }
}

export function useGiftFormChecks(state: GiftFormState) {
  const { translate } = useI18n()
  const settings = useSiteSettings()
  const { values, photos, editedGift, isAdminEdit, errors } = state

  /** Required fields (a site setting) that this save leaves empty; an edit only checks the fields it touches. */
  function showMissingRequiredFields(changedKeys: string[] | null): void {
    const presence = describeGiftPresence(values, photos.value.length > 0)
    const touched = changedKeys ? listTouchedGiftFields(values.kind, changedKeys) : undefined
    for (const field of listMissingGiftFields(settings.value.giftFieldModes, values.kind, presence, touched)) {
      errors.showFieldError(GIFT_FIELD_INPUTS[field], translate('validation.required'))
    }
    // An edit that removes every photo of an item whose photo is required
    const isPhotoRequired = values.kind === 'item' && readFieldMode(settings.value.giftFieldModes, 'item', 'photo') === 'required'
    if (changedKeys && isPhotoRequired && !photos.value.length && editedGift.value?.photos.length) errors.showFieldError('photo', translate('validation.required'))
    const asksUnits = values.kind === 'item' && settings.value.quantityMode === 'available' && values.quantity > 1
    if (asksUnits && values.partialOk === null) errors.showFieldError('partialOk', translate('validation.partialChoice'))
    const isOption = values.kind === 'item' && values.grouping !== 'single'
    if (isOption && values.groupChoice === 'new' && !values.newGroupName.trim()) errors.showFieldError('newGroupName', translate('validation.groupName'))
    if (isOption && values.groupChoice === 'existing' && !values.groupId) errors.showFieldError('groupId', translate('validation.groupName'))
  }

  /** The checked request, or null after showing what is wrong. */
  function validateGiftForm(): GiftCreateRequest | GiftUpdateRequest | null {
    errors.clearErrors()
    const { parsed, changedKeys } = prepareGiftRequest(values, settings.value, editedGift.value, isAdminEdit.value)
    if (!parsed.success) errors.showValidationErrors(parsed.error, 'giftForm.checkFields')
    showMissingRequiredFields(changedKeys)
    if (errors.hasErrors.value && !errors.formError.value) errors.formError.value = translate('giftForm.checkFields')
    return parsed.success && !errors.hasErrors.value ? parsed.data : null
  }

  /**
   * Recommended fields (16.9.0) the gift would keep empty: asked once per gift (never when the admin edits it). The
   * photo counts as the main one.
   */
  function listRecommendationGap(): GiftField[] {
    if (isAdminEdit.value || editedGift.value?.recommendationsSeen) return []
    return listMissingRecommendedFields(settings.value.giftFieldModes, values.kind, describeGiftPresence(values, photos.value.length > 0))
  }

  return { validateGiftForm, listRecommendationGap }
}
