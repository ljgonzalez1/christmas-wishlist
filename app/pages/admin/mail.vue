<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useMailSettingsForm } from '~/composables/mail-settings-form'

/** Mail server (SMTP / SMTP2GO API / log only / off), sender, "view in browser" link, test and notifications. */
definePageMeta({ layout: 'admin' })
const { translate } = useI18n()
useHead(() => ({ title: translate('admin.nav.mail') }))
const { mailSettings, values, errors, connectionWarning, isSaving, saveMailSettings } = await useMailSettingsForm()
const { fieldErrors, formError } = errors
</script>

<template>
  <div class="grid gap-3 sm:gap-5">
    <PageHeader :title="translate('admin.mail.title')" />
    <form
      method="post"
      class="card grid gap-3 sm:grid-cols-2 sm:gap-4"
      novalidate
      @submit.prevent="saveMailSettings"
    >
      <MailTransportFields
        :values="values"
        :stored="mailSettings"
        :field-errors="fieldErrors"
      />
      <p
        v-if="mailSettings"
        class="glass-soft p-3 text-sm sm:col-span-2"
        :class="mailSettings.isLinkOriginPublic ? '' : 'border-warn/40 bg-warn/10 font-semibold'"
        :role="mailSettings.isLinkOriginPublic ? undefined : 'alert'"
      >
        {{ translate(mailSettings.isLinkOriginPublic ? 'admin.mail.linksTo' : 'admin.mail.linksLocal', { origin: mailSettings.linkOrigin }) }}
      </p>
      <MailSenderFields
        :values="values"
        :default-from-address="mailSettings?.defaultFromAddress ?? ''"
        :site-origin="mailSettings?.linkOrigin ?? ''"
        :field-errors="fieldErrors"
      />
      <p
        v-if="connectionWarning"
        class="glass-soft border-warn/40 bg-warn/10 p-3 text-sm font-semibold sm:col-span-2"
        role="alert"
      >
        {{ connectionWarning }}
      </p>
      <p
        v-if="formError"
        class="field-error sm:col-span-2"
        role="alert"
      >
        {{ formError }}
      </p>
      <div class="sm:col-span-2">
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="isSaving"
        >
          {{ translate('admin.mail.save') }}
        </button>
      </div>
    </form>
    <MailTestCard />
    <MailNotificationsCard
      v-if="mailSettings"
      :settings="mailSettings"
    />
  </div>
</template>
