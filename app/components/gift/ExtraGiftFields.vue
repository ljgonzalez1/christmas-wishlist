<script setup lang="ts">
import { EXTRA_GIFT_STATUSES } from '#shared/constants/statuses'
import { KNOWN_STORES } from '#shared/constants/stores'
import type { ExtraGiftFormValues } from '~/composables/extra-gift-form'
import { useI18n } from '~/composables/i18n'

/** The fields of an extra gift (the values object is edited in place by v-model on each input). */
const props = defineProps<{ values: ExtraGiftFormValues, fieldErrors: Record<string, string> }>()
const { translate, siteLocaleProfile } = useI18n()
const fieldIds = { name: useId(), price: useId(), url: useId(), store: useId(), stores: useId(), notes: useId(), status: useId() }
const knownStores = computed(() => KNOWN_STORES[siteLocaleProfile.value.country])
const form = toRef(props, 'values')
</script>

<template>
  <ExtraRecipientField
    v-model:public-id="form.recipientPublicId"
    v-model:name="form.recipient"
    :errors="fieldErrors"
  />
  <div>
    <label
      :for="fieldIds.name"
      class="label"
    >{{ translate('extras.gift') }}<RequiredMark :is-required="true" /></label>
    <input
      :id="fieldIds.name"
      v-model="form.name"
      class="input"
      maxlength="120"
      :placeholder="translate('extras.giftPh')"
      :aria-invalid="!!fieldErrors.name"
      :aria-describedby="fieldErrors.name ? `${fieldIds.name}-error` : undefined"
    >
    <FieldError
      :id="`${fieldIds.name}-error`"
      :message="fieldErrors.name"
    />
  </div>
  <div>
    <label
      :for="fieldIds.price"
      class="label"
    >{{ translate('common.price') }}<RequiredMark :is-required="false" /></label>
    <MoneyInput
      :id="fieldIds.price"
      v-model="form.price"
      :invalid="!!fieldErrors.price"
      :describedby="fieldErrors.price ? `${fieldIds.price}-error` : undefined"
    />
    <FieldError
      :id="`${fieldIds.price}-error`"
      :message="fieldErrors.price"
    />
  </div>
  <div>
    <label
      :for="fieldIds.status"
      class="label"
    >{{ translate('common.status') }}<RequiredMark :is-required="true" /></label>
    <select
      :id="fieldIds.status"
      v-model="form.status"
      class="input"
    >
      <option
        v-for="status in EXTRA_GIFT_STATUSES"
        :key="status"
        :value="status"
      >
        {{ translate(`extraStatus.${status}`) }}
      </option>
    </select>
  </div>
  <div>
    <label
      :for="fieldIds.url"
      class="label"
    >{{ translate('giftForm.url') }}<RequiredMark :is-required="false" /></label>
    <LinkInput
      :id="fieldIds.url"
      v-model="form.url"
      :placeholder="translate('giftForm.urlPh')"
      :invalid="!!fieldErrors.url"
      :describedby="fieldErrors.url ? `${fieldIds.url}-error` : undefined"
    />
    <FieldError
      :id="`${fieldIds.url}-error`"
      :message="fieldErrors.url"
    />
  </div>
  <div>
    <label
      :for="fieldIds.store"
      class="label"
    >{{ translate('giftForm.store') }}<RequiredMark :is-required="false" /></label>
    <input
      :id="fieldIds.store"
      v-model="form.store"
      class="input"
      maxlength="80"
      :list="fieldIds.stores"
      :placeholder="translate('giftForm.storePh')"
    >
    <datalist :id="fieldIds.stores">
      <option
        v-for="store in knownStores"
        :key="store"
        :value="store"
      />
    </datalist>
  </div>
  <div class="md:col-span-2">
    <label
      :for="fieldIds.notes"
      class="label"
    >{{ translate('giftDetail.notes') }}<RequiredMark :is-required="false" /></label>
    <textarea
      :id="fieldIds.notes"
      v-model="form.notes"
      class="input"
      maxlength="1000"
    />
  </div>
</template>
