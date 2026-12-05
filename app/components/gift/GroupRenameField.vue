<script setup lang="ts">
import { useGiftGroupDialog, useGiftListVersion } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useGiftGroupService } from '~/composables/services'
import { useToast } from '~/composables/toast'
import { readFailureMessage } from '~/utils/failure-message'

/** The owner renames a group of options (saved once the server confirms it). */
const props = defineProps<{ groupId: string, name: string }>()
const { translate } = useI18n()
const groupService = useGiftGroupService()
const { dialog } = useGiftGroupDialog()
const { invalidateGiftLists } = useGiftListVersion()
const toast = useToast()
const fieldId = useId()
const draft = ref(props.name)
const isSaving = ref(false)
watch(() => props.name, (saved) => {
  draft.value = saved
})

async function saveName(): Promise<void> {
  const name = draft.value.trim()
  if (!name || name === props.name) return
  isSaving.value = true
  try {
    toast.showSuccess((await groupService.renameGroup(props.groupId, name)).message)
    if (dialog.value.group) dialog.value = { ...dialog.value, group: { ...dialog.value.group, name } }
    invalidateGiftLists()
  }
  catch (error) {
    toast.showError(readFailureMessage(error, translate('common.unknownError')))
  }
  finally {
    isSaving.value = false
  }
}
</script>

<template>
  <form
    method="post"
    class="flex flex-wrap items-end gap-2"
    @submit.prevent="saveName"
  >
    <div class="min-w-0 flex-1">
      <label
        :for="fieldId"
        class="label"
      >{{ translate('groups.name') }}<RequiredMark :is-required="true" /></label>
      <input
        :id="fieldId"
        v-model="draft"
        class="input"
        maxlength="120"
        required
      >
    </div>
    <button
      type="submit"
      class="btn btn-ghost"
      :disabled="isSaving || !draft.trim() || draft.trim() === name"
    >
      {{ translate('common.save') }}
    </button>
  </form>
</template>
