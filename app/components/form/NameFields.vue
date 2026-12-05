<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'

/** Given name(s), always required, and family name(s), required unless the admin made them optional. */
const givenNames = defineModel<string>('givenNames', { required: true })
const familyNames = defineModel<string>('familyNames', { required: true })
defineProps<{ errors: Record<string, string> }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const isFamilyRequired = computed(() => settings.value.accountRequiredFields.familyNames)
const fieldIds = { given: useId(), family: useId(), givenError: useId(), familyError: useId() }
</script>

<template>
  <div class="grid gap-3 sm:col-span-2 sm:grid-cols-2">
    <div>
      <label
        :for="fieldIds.given"
        class="label"
      >{{ translate('common.givenNames') }}<RequiredMark :is-required="true" /></label>
      <input
        :id="fieldIds.given"
        v-model="givenNames"
        class="input"
        maxlength="60"
        autocomplete="given-name"
        autocapitalize="words"
        required
        aria-required="true"
        :aria-invalid="!!errors.givenNames"
        :aria-describedby="errors.givenNames ? fieldIds.givenError : undefined"
      >
      <FieldError
        :id="fieldIds.givenError"
        :message="errors.givenNames"
      />
    </div>
    <div>
      <label
        :for="fieldIds.family"
        class="label"
      >{{ translate('common.familyNames') }}<RequiredMark :is-required="isFamilyRequired" /></label>
      <input
        :id="fieldIds.family"
        v-model="familyNames"
        class="input"
        maxlength="60"
        autocomplete="family-name"
        autocapitalize="words"
        :required="isFamilyRequired"
        :aria-required="isFamilyRequired"
        :aria-invalid="!!errors.familyNames"
        :aria-describedby="errors.familyNames ? fieldIds.familyError : undefined"
      >
      <FieldError
        :id="fieldIds.familyError"
        :message="errors.familyNames"
      />
    </div>
  </div>
</template>
