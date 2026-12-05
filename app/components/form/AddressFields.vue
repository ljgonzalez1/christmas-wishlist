<script setup lang="ts">
import { ADDRESS_FIELDS, type Address, getAddressFormat } from '#shared/domain/address'
import { COUNTRY_CODES, type CountryCode } from '#shared/i18n/locale-codes'
import type { AddressField } from '#shared/i18n/locale-profile'
import { sanitizeText } from '#shared/text/sanitize-text'
import { useI18n } from '~/composables/i18n'

/** An address with the fields and labels of its country (CL comuna, MX colonia, US ZIP, GB postcode…). */
const address = defineModel<Address | null>({ default: null })
/** isRequired: the account must have an address (sign-up setting); then the fields its country needs get the asterisk */
const props = withDefaults(defineProps<{ errors?: Record<string, string>, isRequired?: boolean }>(), { errors: () => ({}), isRequired: false })
const { translate, siteLocaleProfile } = useI18n()
const baseId = useId()
const AUTOCOMPLETE: Record<AddressField, string> = {
  line1: 'address-line1', line2: 'address-line2', district: 'address-level3', city: 'address-level2', region: 'address-level1', postalCode: 'postal-code',
}
const country = ref<CountryCode>(address.value?.country ?? siteLocaleProfile.value.country)
const fields = computed(() => getAddressFormat(country.value).fields)
const requiredFields = computed(() => getAddressFormat(country.value).required)
const values = reactive(Object.fromEntries(ADDRESS_FIELDS.map(field => [field, address.value?.[field] ?? ''])) as Record<AddressField, string>)

/** null when every field is empty: no address is stored then. */
function publishAddress(): void {
  if (!fields.value.some(field => values[field].trim())) {
    address.value = null
    return
  }
  const updated: Address = { country: country.value, line1: null, line2: null, district: null, city: null, region: null, postalCode: null }
  for (const field of fields.value) updated[field] = sanitizeText(values[field]) || null
  address.value = updated
}

watch([country, values], publishAddress, { deep: true })

function readFieldError(field: AddressField): string | undefined {
  return props.errors[`address.${field}`]
}
</script>

<template>
  <fieldset>
    <legend class="label">
      {{ translate('address.title') }}
    </legend>
    <div class="grid gap-3 sm:grid-cols-2">
      <div class="sm:col-span-2">
        <label
          :for="`${baseId}-country`"
          class="label"
        >{{ translate('address.country') }}<RequiredMark :is-required="props.isRequired" /></label>
        <select
          :id="`${baseId}-country`"
          v-model="country"
          class="input"
        >
          <option
            v-for="countryCode in COUNTRY_CODES"
            :key="countryCode"
            :value="countryCode"
          >
            {{ translate(`address.countries.${countryCode}`) }}
          </option>
        </select>
      </div>
      <div
        v-for="field in fields"
        :key="field"
        :class="field === 'line1' ? 'sm:col-span-2' : ''"
      >
        <label
          :for="`${baseId}-${field}`"
          class="label"
        >{{ translate(`address.${country}.${field}`) }}<RequiredMark :is-required="props.isRequired && requiredFields.includes(field)" /></label>
        <input
          :id="`${baseId}-${field}`"
          v-model="values[field]"
          class="input"
          maxlength="100"
          :autocomplete="AUTOCOMPLETE[field]"
          :aria-invalid="!!readFieldError(field)"
          :aria-describedby="readFieldError(field) ? `${baseId}-${field}-error` : undefined"
        >
        <FieldError
          :id="`${baseId}-${field}-error`"
          :message="readFieldError(field)"
        />
      </div>
    </div>
  </fieldset>
</template>
