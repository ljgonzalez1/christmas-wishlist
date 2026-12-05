<script setup lang="ts">
import { getMonthName } from '#shared/i18n/calendar'
import { useI18n } from '~/composables/i18n'
import type { SiteSettingsValues } from '~/composables/site-settings-form'

/** The "General" group (16.10.1): the date of the exchange, the announcement for everyone, language and time zone. */
const props = defineProps<{ values: SiteSettingsValues, fieldErrors: Record<string, string> }>()
const { translate, locale } = useI18n()
const form = toRef(props, 'values')
const fieldIds = { day: useId(), month: useId(), announcement: useId() }
const MONTH_NUMBERS = Array.from({ length: 12 }, (_unused, index) => index + 1)
</script>

<template>
  <div class="grid gap-3 sm:gap-4">
    <div class="grid grid-cols-2 gap-2 sm:max-w-md sm:gap-3">
      <div>
        <label
          :for="fieldIds.day"
          class="label"
        >{{ translate('admin.settings.eventDay') }}<RequiredMark :is-required="true" /></label>
        <input
          :id="fieldIds.day"
          v-model.number="form.eventDay"
          class="input"
          type="number"
          min="1"
          max="31"
          :aria-invalid="!!fieldErrors.eventDate"
        >
      </div>
      <div>
        <label
          :for="fieldIds.month"
          class="label"
        >{{ translate('admin.settings.eventMonth') }}<RequiredMark :is-required="true" /></label>
        <select
          :id="fieldIds.month"
          v-model="form.eventMonth"
          class="input"
        >
          <option
            v-for="month in MONTH_NUMBERS"
            :key="month"
            :value="month"
          >
            {{ getMonthName(month, locale) }}
          </option>
        </select>
      </div>
      <FieldError
        class="col-span-2"
        :message="fieldErrors.eventDate"
      />
    </div>
    <div>
      <label
        :for="fieldIds.announcement"
        class="label"
      >{{ translate('admin.settings.announcement') }}<RequiredMark :is-required="false" /></label>
      <textarea
        :id="fieldIds.announcement"
        v-model="form.announcement"
        class="input"
        maxlength="300"
        :placeholder="translate('admin.settings.announcementPh')"
      />
    </div>
    <SiteLocaleFields
      :values="form"
      :field-errors="fieldErrors"
    />
  </div>
</template>
