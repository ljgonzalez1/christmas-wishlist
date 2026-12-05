<script setup lang="ts">
import type { MailSettingsView } from '#shared/contracts/admin'
import { MAIL_TEMPLATES, type MailTemplate } from '#shared/constants/mail'
import { useI18n } from '~/composables/i18n'
import { useAdminMailService } from '~/composables/services'
import { useToast } from '~/composables/toast'
import { readFailureMessage } from '~/utils/failure-message'

/** Which e-mails the site sends (some are mandatory: verification, password reset…). */
const props = defineProps<{ settings: MailSettingsView }>()
const { translate } = useI18n()
const mailService = useAdminMailService()
const toast = useToast()
const enabledTemplates = reactive<Record<MailTemplate, boolean>>({ ...props.settings.enabled })

function isMandatory(template: MailTemplate): boolean {
  return props.settings.mandatory.includes(template)
}

async function saveNotifications(): Promise<void> {
  try {
    const saved = await mailService.saveMailNotifications({ enabled: { ...enabledTemplates } })
    Object.assign(enabledTemplates, saved.enabled)
    toast.showSuccess(translate('common.savedOk'))
  }
  catch (error) {
    toast.showError(readFailureMessage(error, translate('common.unknownError')))
  }
}
</script>

<template>
  <section class="card grid gap-2 sm:gap-3">
    <h2 class="section-title">
      {{ translate('admin.mail.notifications') }}
    </h2>
    <p class="text-muted">
      {{ translate('admin.mail.notificationsLead') }}
    </p>
    <ul class="grid gap-1.5 sm:grid-cols-2 sm:gap-2">
      <li
        v-for="template in MAIL_TEMPLATES"
        :key="template"
      >
        <label class="glass-soft flex items-center gap-2.5 px-2.5 py-2 sm:gap-3 sm:px-3 sm:py-2.5">
          <input
            v-model="enabledTemplates[template]"
            type="checkbox"
            class="size-5 accent-berry-600"
            :disabled="isMandatory(template)"
          >
          <span class="min-w-0 flex-1 font-semibold">{{ translate(`notifications.${template}`) }}</span>
          <span
            v-if="isMandatory(template)"
            class="chip"
          >{{ translate('admin.mail.always') }}</span>
        </label>
      </li>
    </ul>
    <div>
      <button
        type="button"
        class="btn btn-primary"
        @click="saveNotifications"
      >
        {{ translate('admin.mail.saveNotifications') }}
      </button>
    </div>
  </section>
</template>
