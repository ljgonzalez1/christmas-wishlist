<script setup lang="ts">
import { getMonthName } from '#shared/i18n/calendar'
import { useI18n } from '~/composables/i18n'

/** Birthday as day and month (no year: nobody needs the age). Both or neither. */
const day = defineModel<number | null>('day', { required: true })
const month = defineModel<number | null>('month', { required: true })
withDefaults(defineProps<{ errors: Record<string, string>, isRequired?: boolean }>(), { isRequired: false })
const { translate, locale } = useI18n()
const fieldIds = { day: useId(), month: useId(), error: useId() }
const MONTH_NUMBERS = Array.from({ length: 12 }, (_unused, index) => index + 1)
</script>

<template>
  <div class="grid grid-cols-2 gap-2 sm:gap-3">
    <div>
      <label
        :for="fieldIds.day"
        class="label"
      >{{ translate('settings.birthdayDay') }}<RequiredMark :is-required="isRequired" /></label>
      <input
        :id="fieldIds.day"
        v-model.number="day"
        class="input"
        type="number"
        min="1"
        max="31"
        inputmode="numeric"
        autocomplete="bday-day"
        :aria-required="isRequired"
        :aria-invalid="!!errors.birthdayDay"
        :aria-describedby="errors.birthdayDay || errors.birthdayMonth ? fieldIds.error : undefined"
      >
    </div>
    <div>
      <label
        :for="fieldIds.month"
        class="label"
      >{{ translate('settings.birthdayMonth') }}<RequiredMark :is-required="isRequired" /></label>
      <select
        :id="fieldIds.month"
        v-model="month"
        class="input"
        autocomplete="bday-month"
        :aria-required="isRequired"
        :aria-invalid="!!errors.birthdayMonth"
        :aria-describedby="errors.birthdayDay || errors.birthdayMonth ? fieldIds.error : undefined"
      >
        <option :value="null">
          {{ translate('common.dash') }}
        </option>
        <option
          v-for="monthNumber in MONTH_NUMBERS"
          :key="monthNumber"
          :value="monthNumber"
        >
          {{ getMonthName(monthNumber, locale) }}
        </option>
      </select>
    </div>
    <FieldError
      :id="fieldIds.error"
      class="col-span-2"
      :message="errors.birthdayDay || errors.birthdayMonth"
    />
  </div>
</template>
