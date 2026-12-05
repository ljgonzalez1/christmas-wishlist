<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useAdminMailService } from '~/composables/services'
import { useSession } from '~/composables/session'
import { useToast } from '~/composables/toast'
import { readFailureMessage } from '~/utils/failure-message'

/** Sends a test e-mail with the saved settings; the answer (where its links go, whether the "open in the browser"
 *  link went with it) stays visible under the form, not only in a passing toast. */
const { translate } = useI18n()
const mailService = useAdminMailService()
const toast = useToast()
const { account } = useSession()
const recipientFieldId = useId()
const recipient = ref(account.value?.email ?? '')
const isSending = ref(false)
const result = ref<{ text: string, isError: boolean } | null>(null)

async function sendTestMail(): Promise<void> {
  isSending.value = true
  result.value = null
  try {
    const { message } = await mailService.sendTestMail(recipient.value)
    result.value = { text: message, isError: false }
    toast.showSuccess(translate('admin.mail.testDone'))
  }
  catch (error) {
    const text = readFailureMessage(error, translate('common.unknownError'))
    result.value = { text, isError: true }
    toast.showError(text)
  }
  finally {
    isSending.value = false
  }
}
</script>

<template>
  <section class="card grid gap-2 sm:gap-3">
    <h2 class="section-title">
      {{ translate('admin.mail.test') }}
    </h2>
    <form
      method="post"
      class="flex flex-wrap items-end gap-2 sm:gap-3"
      @submit.prevent="sendTestMail"
    >
      <div class="min-w-0 flex-1">
        <label
          :for="recipientFieldId"
          class="label"
        >{{ translate('admin.mail.testTo') }}<RequiredMark :is-required="true" /></label>
        <input
          :id="recipientFieldId"
          v-model="recipient"
          class="input"
          type="email"
          autocapitalize="off"
        >
      </div>
      <button
        type="submit"
        class="btn btn-ghost"
        :disabled="isSending || !recipient"
      >
        <span
          v-if="isSending"
          class="spinner"
        />{{ translate('admin.mail.test') }}
      </button>
    </form>
    <p
      v-if="result"
      class="glass-soft p-3 text-sm"
      :class="result.isError ? 'border-bad/40 bg-bad/10 font-semibold' : ''"
      role="status"
    >
      {{ result.text }}
    </p>
  </section>
</template>
