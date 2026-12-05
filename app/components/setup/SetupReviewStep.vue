<script setup lang="ts">
import { getLocaleProfile } from '#shared/i18n/locale-profiles'
import type { SetupWizard } from '~/composables/setup-wizard'
import { useI18n } from '~/composables/i18n'
import type { SetupStep } from '~/utils/setup-steps'

/** One line per part with a way back to its screen; installing saves everything else and signs the admin in. */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const emit = defineEmits<{ edit: [step: SetupStep] }>()
const { translate } = useI18n()
const values = props.wizard.values

const lines = computed((): { step: SetupStep, text: string }[] => {
  const { locale, admin, network, storage, buckets, access } = values
  const formatYesNo = (flag: boolean): string => translate(flag ? 'setup.yes' : 'setup.no')
  return [
    { step: 'locale', text: translate('setup.reviewLocale', {
      structure: getLocaleProfile(locale.structureLocale).nativeName, locale: getLocaleProfile(locale.defaultLocale).nativeName,
      language: translate(`lang.${locale.defaultLanguage}`), zone: locale.timeZone,
    }) },
    { step: 'admin', text: translate('setup.reviewAdmin', { name: `${admin.givenNames} ${admin.familyNames}`.trim(), email: admin.email }) },
    { step: 'frontend', text: translate('setup.reviewFrontend', { origins: network.frontendOrigins.join(', ') }) },
    { step: 'api', text: translate('setup.reviewApi', { entries: network.apiEntries.map((entry, index) => `${index + 1}. ${entry}`).join(' · ') }) },
    { step: 'storage', text: translate('setup.reviewStorage', {
      storage: storage.driver === 's3' ? storage.endpoint : storage.directory, buckets: Object.values(buckets).join(', '), entries: network.cdnEntries.join(', '),
    }) },
    { step: 'access', text: translate('setup.reviewAccess', {
      mode: translate(`setup.modes.${access.registrationMode}.title`), release: formatYesNo(access.allowRelease), days: access.sessionDays,
    }) },
  ]
})
</script>

<template>
  <ul class="grid gap-2">
    <li
      v-for="line in lines"
      :key="line.step"
      class="glass-soft flex items-start gap-3 p-3"
    >
      <span class="min-w-0 flex-1 text-sm break-words">{{ line.text }}</span>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :aria-label="`${translate('common.edit')}: ${translate(`setup.steps.${line.step}.title`)}`"
        @click="emit('edit', line.step)"
      >
        {{ translate('common.edit') }}
      </button>
    </li>
  </ul>
</template>
