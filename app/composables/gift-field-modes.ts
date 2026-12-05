import type { GiftKind } from '#shared/constants/statuses'
import { readFieldMode, type FieldMode, type GiftField } from '#shared/domain/gift-fields'
import { useSiteSettings } from './site-settings'

/** The admin's mode of each field for the kind being edited: hidden fields are never shown. */
export function useGiftFieldModes(readKind: () => GiftKind) {
  const settings = useSiteSettings()
  const readMode = (field: GiftField): FieldMode => readFieldMode(settings.value.giftFieldModes, readKind(), field)
  return {
    isShown: (field: GiftField): boolean => readMode(field) !== 'off',
    isRequired: (field: GiftField): boolean => readMode(field) === 'required',
    /** 16.9.0: the admin recommends it (a reminder once per gift when it stays empty) */
    isRecommended: (field: GiftField): boolean => readMode(field) === 'recommended',
  }
}
