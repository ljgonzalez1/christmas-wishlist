<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/** Phone with the country's example; required or optional as the caller says. */
withDefaults(defineProps<{ error?: string, isRequired?: boolean }>(), { error: undefined, isRequired: false })
const phone = defineModel<string | null>({ required: true })
const { translate, siteLocaleProfile } = useI18n()
const fieldIds = { phone: useId(), hint: useId(), error: useId() }
</script>

<template>
  <div>
    <label
      :for="fieldIds.phone"
      class="label"
    >{{ translate('settings.phone') }}<RequiredMark :is-required="isRequired" /></label>
    <PhoneInput
      :id="fieldIds.phone"
      v-model="phone"
      :invalid="!!error"
      :describedby="error ? `${fieldIds.hint} ${fieldIds.error}` : fieldIds.hint"
    />
    <p
      :id="fieldIds.hint"
      class="hint"
    >
      {{ translate('settings.phoneHint', { example: siteLocaleProfile.phoneExample }) }}
    </p>
    <FieldError
      :id="fieldIds.error"
      :message="error"
    />
  </div>
</template>
