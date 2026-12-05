<script setup lang="ts">
import { normalizePhone } from '#shared/i18n/phone'
import { useI18n } from '~/composables/i18n'

/** A phone typed freely and kept as E.164 (+56912345678) with the SITE's country code (its .env locale). */
const phone = defineModel<string | null>({ default: null })
const props = withDefaults(defineProps<{ id: string, invalid?: boolean, describedby?: string }>(), { invalid: false, describedby: undefined })
const { siteLocale, siteLocaleProfile, translate, formatPhone } = useI18n()
const typedText = ref(formatPhone(phone.value) || phone.value || '')
const localError = ref<string | null>(null)

watch(phone, (value) => {
  if (normalizePhone(typedText.value, siteLocale.value) !== value) typedText.value = formatPhone(value) || value || ''
})

/** While typing, a complete number already counts (the text is only reformatted when leaving the field). */
function keepValidNumber(): void {
  const e164 = typedText.value.trim() ? normalizePhone(typedText.value, siteLocale.value) : null
  if (e164 || !typedText.value.trim()) phone.value = e164
}

function commitTypedPhone(): void {
  localError.value = null
  if (!typedText.value.trim()) {
    phone.value = null
    return
  }
  const e164 = normalizePhone(typedText.value, siteLocale.value)
  if (!e164) {
    localError.value = translate('validation.phone', { example: siteLocaleProfile.value.phoneExample })
    return
  }
  phone.value = e164
  typedText.value = formatPhone(e164)
}
</script>

<template>
  <div>
    <input
      :id="props.id"
      v-model="typedText"
      type="tel"
      class="input"
      inputmode="tel"
      autocomplete="tel"
      :placeholder="siteLocaleProfile.phoneExample"
      :aria-invalid="props.invalid || !!localError"
      :aria-describedby="props.describedby"
      @input="keepValidNumber"
      @blur="commitTypedPhone"
      @change="commitTypedPhone"
    >
    <p
      v-if="localError"
      class="field-error"
    >
      {{ localError }}
    </p>
  </div>
</template>
