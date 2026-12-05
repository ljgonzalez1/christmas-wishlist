<script setup lang="ts">
import { LANGUAGES } from '#shared/i18n/locale-codes'
import { getLocaleProfile } from '#shared/i18n/locale-profiles'
import type { SiteSettingsValues } from '~/composables/site-settings-form'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'

/** Default regional format and language, the site's time zone, and the profile structure fixed at installation. */
const props = defineProps<{ values: SiteSettingsValues, fieldErrors: Record<string, string> }>()
const values = toRef(props, 'values')
const { translate } = useI18n()
const settings = useSiteSettings()
const fieldIds = { locale: useId(), language: useId(), timeZone: useId() }
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2 sm:gap-4">
    <div>
      <label
        :for="fieldIds.locale"
        class="label"
      >{{ translate('admin.settings.defaultLocale') }}<RequiredMark :is-required="true" /></label>
      <LocaleSelect
        :id="fieldIds.locale"
        v-model="values.defaultLocale"
        :allow-auto="false"
      />
      <p class="hint">
        {{ translate('admin.settings.defaultLocaleHint') }}
      </p>
    </div>
    <div>
      <label
        :for="fieldIds.language"
        class="label"
      >{{ translate('admin.settings.defaultLanguage') }}<RequiredMark :is-required="true" /></label>
      <select
        :id="fieldIds.language"
        v-model="values.defaultLanguage"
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
      <p class="hint">
        {{ translate('admin.settings.defaultLanguageHint') }}
      </p>
    </div>
    <p class="hint sm:col-span-2">
      {{ translate('admin.settings.structureLocale', { region: getLocaleProfile(settings.structureLocale).nativeName }) }}
    </p>
    <div>
      <label
        :for="fieldIds.timeZone"
        class="label"
      >{{ translate('admin.settings.timeZone') }}<RequiredMark :is-required="true" /></label>
      <input
        :id="fieldIds.timeZone"
        v-model="values.timeZone"
        class="input"
        maxlength="64"
        autocapitalize="off"
        spellcheck="false"
        :aria-invalid="!!fieldErrors.timeZone"
        :aria-describedby="fieldErrors.timeZone ? `${fieldIds.timeZone}-error` : undefined"
      >
      <p class="hint">
        {{ translate('admin.settings.timeZoneHint') }}
      </p>
      <FieldError
        :id="`${fieldIds.timeZone}-error`"
        :message="fieldErrors.timeZone"
      />
    </div>
  </div>
</template>
