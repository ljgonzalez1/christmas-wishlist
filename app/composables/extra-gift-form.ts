import type { Ref } from 'vue'
import type { ExtraGiftStatus } from '#shared/constants/statuses'
import type { ExtraGift } from '#shared/contracts/spending'
import { extraGiftCreateSchema, extraGiftUpdateSchema } from '#shared/validation/extra-gift'
import type { ImageUpload } from '~/services/api/multipart-body'
import { useSchemaForm } from './schema-form'
import { useI18n } from './i18n'
import { useExtraGiftService } from './services'
import { useToast } from './toast'

export interface ExtraGiftFormValues {
  /** A member of the app, or null for somebody outside it (then `recipient` holds the name) */
  recipientPublicId: string | null
  recipient: string
  name: string
  price: number | null
  url: string
  store: string
  notes: string
  status: ExtraGiftStatus
}

function createEmptyExtraGiftForm(): ExtraGiftFormValues {
  return { recipientPublicId: null, recipient: '', name: '', price: null, url: '', store: '', notes: '', status: 'idea' }
}

function readExtraGiftFormValues(extraGift: ExtraGift): ExtraGiftFormValues {
  return {
    recipientPublicId: extraGift.recipientPublicId, recipient: extraGift.recipientPublicId ? '' : extraGift.recipient, name: extraGift.name, price: extraGift.price, url: extraGift.url ?? '',
    store: extraGift.store ?? '', notes: extraGift.notes ?? '', status: extraGift.status,
  }
}

/** A member's gift carries no typed name (their own name is used). */
function buildSubmittedValues(values: ExtraGiftFormValues): ExtraGiftFormValues {
  return { ...values, recipient: values.recipientPublicId ? '' : values.recipient }
}

/** Create or edit a gift outside the wish lists, for a member or anybody else (the photo is optional). */
export function useExtraGiftForm(editedExtraGift: Ref<ExtraGift | null>, onSaved: () => void) {
  const extraGiftService = useExtraGiftService()
  const toast = useToast()
  const { translate } = useI18n()
  const { errors, isSaving, submitPrepared } = useSchemaForm()
  const values = reactive<ExtraGiftFormValues>(createEmptyExtraGiftForm())
  const photo = ref<ImageUpload | null>(null)

  function resetExtraGiftForm(): void {
    errors.clearErrors()
    photo.value = null
    Object.assign(values, editedExtraGift.value ? readExtraGiftFormValues(editedExtraGift.value) : createEmptyExtraGiftForm())
  }

  async function saveExtraGift(): Promise<void> {
    const existing = editedExtraGift.value
    if (existing) {
      const parsed = extraGiftUpdateSchema.safeParse(buildSubmittedValues(values))
      if (!parsed.success) return errors.showValidationErrors(parsed.error, 'giftForm.checkFields')
      await extraGiftService.updateExtraGift(existing.id, parsed.data)
      if (photo.value) await extraGiftService.replaceExtraGiftPhoto(existing.id, photo.value)
    }
    else {
      const parsed = extraGiftCreateSchema.safeParse(buildSubmittedValues(values))
      if (!parsed.success) return errors.showValidationErrors(parsed.error, 'giftForm.checkFields')
      await extraGiftService.createExtraGift(parsed.data, photo.value)
    }
    toast.showSuccess(translate('extras.saved'))
    onSaved()
  }

  async function submitExtraGiftForm(): Promise<void> {
    errors.clearErrors()
    await submitPrepared(saveExtraGift)
  }

  return { values, photo, isSaving, errors, resetExtraGiftForm, submitExtraGiftForm }
}
