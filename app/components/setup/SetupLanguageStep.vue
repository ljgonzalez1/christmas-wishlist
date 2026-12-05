<script setup lang="ts">
import { LANGUAGES } from '#shared/i18n/locale-codes'
import type { SetupWizard } from '~/composables/setup-wizard'
import { useI18n } from '~/composables/i18n'

/** What a visitor sees before choosing: language, regional format and the site's time zone (Christmas, reminders). */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const locale = toRef(props.wizard.values, 'locale')
const { translate } = useI18n()
const ids = { language: useId(), locale: useId() }
const zonesId = useId()
const timeZones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2">
    <div>
      <label
        :for="ids.language"
        class="label"
      >{{ translate('setup.defaultLanguage') }}<RequiredMark :is-required="true" /></label>
      <select
        :id="ids.language"
        v-model="locale.defaultLanguage"
        class="input"
      >
        <option
          v-for="language in LANGUAGES"
          :key="language"
          :value="language"
        >
          {{ translate(`lang.${language}`) }}
        </option>
      </select>
    </div>
    <div>
      <label
        :for="ids.locale"
        class="label"
      >{{ translate('setup.defaultLocale') }}<RequiredMark :is-required="true" /></label>
      <LocaleSelect
        :id="ids.locale"
        v-model="locale.defaultLocale"
        :allow-auto="false"
      />
    </div>
    <FormField
      v-slot="{ id, describedBy, isInvalid }"
      required
      :label="translate('setup.timeZone')"
      :error="errors.timeZone"
      class="sm:col-span-2"
    >
      <input
        :id="id"
        v-model.trim="locale.timeZone"
        class="input font-mono"
        :list="zonesId"
        autocapitalize="off"
        spellcheck="false"
        :aria-invalid="isInvalid"
        :aria-describedby="describedBy"
      >
      <datalist :id="zonesId">
        <option
          v-for="zone in timeZones"
          :key="zone"
          :value="zone"
        />
      </datalist>
    </FormField>
  </div>
</template>
