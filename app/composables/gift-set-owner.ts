import type { Gift } from '#shared/contracts/gift'
import type { SetStructureInput } from '#shared/validation/gift-sets'
import { isApiError } from '~/services/api/api-error'
import { buildStructure, createDraft, removeDraftGifts } from '~/utils/gift-set-draft'
import { useConfirmDialog } from './confirm-dialog'
import { useGiftListVersion } from './gift-dialogs'
import type { useGiftSetPicker } from './gift-set-picker'
import { useI18n } from './i18n'
import { useGiftGroupService } from './services'
import { useToast } from './toast'

/**
 * What the owner of an open combined gift saves (16.8.0; 16.10.3: taking elements out): its structure from the
 * editor, or one element taken out from the list (asked first). Back to options, or with every element taken out
 * (the combined gift is gone), the dialog closes.
 */
export function useGiftSetOwner(picker: ReturnType<typeof useGiftSetPicker>) {
  const { dialog, elements, parts, isBusy } = picker
  const { translate, describeGiftName } = useI18n()
  const { invalidateGiftLists } = useGiftListVersion()
  const { requestConfirmation } = useConfirmDialog()
  const groupService = useGiftGroupService()
  const toast = useToast()
  const isEditing = ref(false)

  async function saveStructure(structure: SetStructureInput): Promise<void> {
    const group = dialog.value.group
    if (!group) return
    isBusy.value = true
    try {
      toast.showSuccess((await groupService.saveStructure(group.id, structure)).message)
      isEditing.value = false
      if (structure.kind === 'options' || !structure.parts?.length) picker.closeGiftGroup()
    }
    catch (error) {
      toast.showError(isApiError(error) ? Object.values(error.fieldErrors)[0] ?? error.message : translate('common.unknownError'))
    }
    finally {
      invalidateGiftLists()
      isBusy.value = false
    }
  }

  /** One element out of the set, from the list: the rest stays exactly as it is. */
  async function removeElement(element: Gift): Promise<void> {
    const isLast = elements.value.length <= 1
    const isConfirmed = await requestConfirmation({
      title: translate('sets.removeConfirmTitle'),
      message: isLast ? translate('sets.removeAllMessage') : translate('sets.removeOneMessage', { name: describeGiftName(element) }),
      confirmLabel: translate('sets.removeConfirm'), isDanger: true,
    })
    if (!isConfirmed) return
    await saveStructure(buildStructure(removeDraftGifts(createDraft(parts.value), [element.id]), [element.id]))
  }

  return { isEditing, saveStructure, removeElement }
}
