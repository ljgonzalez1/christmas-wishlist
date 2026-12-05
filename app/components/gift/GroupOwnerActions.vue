<script setup lang="ts">
import type { Gift, GiftGroupRef, GiftUnits } from '#shared/contracts/gift'
import { useConfirmDialog } from '~/composables/confirm-dialog'
import { useGiftEditorDialog, useGiftGroupDialog, useGiftListVersion } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useGiftGroupService } from '~/composables/services'
import { useToast } from '~/composables/toast'
import { isApiError } from '~/services/api/api-error'

/**
 * The owner's actions on a group of options: add an option, or (16.8.0) turn the group into a set — every option
 * then goes in it, each always included; the parts are arranged afterwards in the set. Refused while somebody gives
 * from the group.
 */
const props = defineProps<{ group: GiftGroupRef, options: Gift[], units: GiftUnits }>()
const { translate } = useI18n()
const { openGiftCreation } = useGiftEditorDialog()
const { openGiftGroup, closeGiftGroup } = useGiftGroupDialog()
const { invalidateGiftLists } = useGiftListVersion()
const { requestConfirmation } = useConfirmDialog()
const groupService = useGiftGroupService()
const toast = useToast()
const isBusy = ref(false)

function addOption(): void {
  openGiftCreation(null, { ...props.group, quantity: props.units.quantity, partialOk: props.units.partialOk, optionCount: props.options.length, parts: [] })
}

async function convertToSet(): Promise<void> {
  const isConfirmed = await requestConfirmation({ title: translate('sets.toSet'), message: translate('sets.toSetMsg'), confirmLabel: translate('sets.toSet') })
  if (!isConfirmed) return
  isBusy.value = true
  try {
    const parts = props.options.map(option => ({ label: null, pickMin: 1, pickMax: 1, giftIds: [option.id] }))
    toast.showSuccess((await groupService.saveStructure(props.group.id, { kind: 'set', parts })).message)
    closeGiftGroup()
    openGiftGroup({ ...props.group, kind: 'set' })
  }
  catch (error) {
    toast.showError(isApiError(error) ? error.message : translate('common.unknownError'))
  }
  finally {
    invalidateGiftLists()
    isBusy.value = false
  }
}
</script>

<template>
  <span class="flex flex-wrap gap-2">
    <button
      type="button"
      class="btn btn-primary"
      @click="addOption"
    >
      {{ translate('groups.addOption') }}
    </button>
    <button
      type="button"
      class="btn btn-ghost"
      :disabled="isBusy"
      @click="convertToSet"
    >
      {{ translate('sets.toSet') }}
    </button>
  </span>
</template>
