<script setup lang="ts">
import type { SetupWizard } from '~/composables/setup-wizard'
import { useI18n } from '~/composables/i18n'

/** A test e-mail with the settings just saved (to the administrator by default); continuing does not require it. */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const { translate } = useI18n()
const fieldId = useId()
const recipient = ref(props.wizard.values.admin.email)
const result = reactive({ message: '', isSent: false })

async function sendTest(): Promise<void> {
  const outcome = await props.wizard.sendMailTest(recipient.value.trim())
  Object.assign(result, { message: outcome.isDone ? translate('setup.mailTestOk') : outcome.message, isSent: outcome.isDone })
}
</script>

<template>
  <div class="grid gap-3">
    <div class="flex flex-wrap items-end gap-2">
      <div class="min-w-0 flex-1">
        <label
          :for="fieldId"
          class="label"
        >{{ translate('setup.mailTestTo') }}<RequiredMark :is-required="true" /></label>
        <input
          :id="fieldId"
          v-model="recipient"
          class="input"
          type="email"
          autocomplete="email"
          autocapitalize="off"
        >
      </div>
      <button
        type="button"
        class="btn btn-ghost"
        :disabled="wizard.isBusy.value || !recipient.trim()"
        @click="sendTest"
      >
        {{ translate('setup.mailTestSend') }}
      </button>
    </div>
    <p
      class="min-h-5 text-sm font-semibold"
      :class="result.isSent ? 'text-ok' : 'text-bad'"
      aria-live="polite"
    >
      {{ result.message }}
    </p>
  </div>
</template>
