<script setup lang="ts">
import { isLocaleCode, LOCALE_CODES, type LocaleCode } from '#shared/i18n/locale-codes'
import { LOCALE_PROFILES } from '#shared/i18n/locale-profiles'
import { useI18n } from '~/composables/i18n'

/** Regional format (language + country conventions) or automatic (from the device). */
const AUTOMATIC = 'auto'
const props = withDefaults(defineProps<{ id: string, modelValue: LocaleCode | null, allowAuto?: boolean }>(), { allowAuto: true })
const emit = defineEmits<{ 'update:modelValue': [value: LocaleCode | null] }>()
const { translate } = useI18n()
const selected = computed({
  get: () => props.modelValue ?? AUTOMATIC,
  set: (value: string) => emit('update:modelValue', isLocaleCode(value) ? value : null),
})
</script>

<template>
  <select
    :id="props.id"
    v-model="selected"
    class="input"
  >
    <option
      v-if="props.allowAuto"
      :value="AUTOMATIC"
    >
      {{ translate('lang.auto') }}
    </option>
    <option
      v-for="localeCode in LOCALE_CODES"
      :key="localeCode"
      :value="localeCode"
    >
      {{ LOCALE_PROFILES[localeCode].nativeName }}
    </option>
  </select>
</template>
