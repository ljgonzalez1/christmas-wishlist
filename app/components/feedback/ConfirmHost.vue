<script setup lang="ts">
import { useConfirmDialog } from '~/composables/confirm-dialog'
import { useI18n } from '~/composables/i18n'

const { dialog, settleConfirmation } = useConfirmDialog()
const { translate } = useI18n()
const typedText = ref('')
const typedInputId = useId()
const reasonInputId = useId()

watch(() => dialog.value.isOpen, (isOpen) => {
  if (isOpen) typedText.value = ''
})

const canConfirm = computed(() => {
  const required = dialog.value.typedConfirmation
  return !required || typedText.value.trim().toUpperCase() === required.expected.toUpperCase()
})

function confirmWhenAllowed(): void {
  if (canConfirm.value) settleConfirmation(true)
}
</script>

<template>
  <BaseModal
    :open="dialog.isOpen"
    :title="dialog.title"
    size="sm"
    @close="settleConfirmation(false)"
  >
    <p
      v-if="dialog.message"
      class="whitespace-pre-line text-fg"
    >
      {{ dialog.message }}
    </p>
    <div
      v-if="dialog.typedConfirmation"
      class="mt-4"
    >
      <label
        :for="typedInputId"
        class="label"
      >{{ dialog.typedConfirmation.label }}<RequiredMark :is-required="true" /></label>
      <input
        :id="typedInputId"
        v-model="typedText"
        class="input"
        autocomplete="off"
        autocapitalize="characters"
        spellcheck="false"
        @keydown.enter.prevent="confirmWhenAllowed"
      >
    </div>
    <div
      v-if="dialog.reasonLabel"
      class="mt-4"
    >
      <label
        :for="reasonInputId"
        class="label"
      >{{ dialog.reasonLabel }}<RequiredMark :is-required="false" /></label>
      <textarea
        :id="reasonInputId"
        v-model="dialog.reason"
        class="input"
        maxlength="300"
      />
    </div>
    <template #footer>
      <button
        type="button"
        class="btn btn-ghost"
        @click="settleConfirmation(false)"
      >
        {{ translate('common.cancel') }}
      </button>
      <button
        type="button"
        class="btn"
        :class="dialog.isDanger ? 'btn-danger' : 'btn-primary'"
        :disabled="!canConfirm"
        @click="settleConfirmation(true)"
      >
        {{ dialog.confirmLabel || translate('common.confirm') }}
      </button>
    </template>
  </BaseModal>
</template>
