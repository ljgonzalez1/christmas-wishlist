<script setup lang="ts">
import { KNOWN_STORES } from '#shared/constants/stores'
import { useI18n } from '~/composables/i18n'
import type { GiftEditLocks } from '~/utils/gift-edit-locks'
import type { GiftFormValues } from '~/utils/gift-form-values'

/**
 * Another place to find the item, both optional: a link and a shop (cheaper there, or in stock). Shown with the main
 * link while the admin shows links. Each is disabled while the admin's rules lock it (by default a gift somebody took
 * keeps its links; its shops may still change).
 */
const props = withDefaults(defineProps<{ values: GiftFormValues, errors: Record<string, string>, locks?: GiftEditLocks }>(), { locks: () => ({}) })
const { translate, siteLocaleProfile } = useI18n()
const fieldIds = { url: useId(), store: useId(), stores: useId(), hint: useId() }
const storeSuggestions = computed(() => KNOWN_STORES[siteLocaleProfile.value.country])
const form = toRef(props, 'values')
</script>

<template>
  <div class="glass-soft grid gap-3 p-3 md:col-span-2 md:grid-cols-2">
    <p
      :id="fieldIds.hint"
      class="md:col-span-2"
    >
      <span class="block font-bold">{{ translate('giftForm.altTitle') }}</span>
      <span class="hint block">{{ translate('giftForm.altHint') }}</span>
    </p>
    <fieldset
      class="contents"
      :disabled="locks.altLink"
    >
      <div>
        <label
          :for="fieldIds.url"
          class="label"
        >{{ translate('giftForm.altUrl') }}<RequiredMark :is-required="false" /></label>
        <LinkInput
          :id="fieldIds.url"
          v-model="form.altUrl"
          :placeholder="translate('giftForm.urlPh')"
          :invalid="!!errors.altUrl"
          :describedby="errors.altUrl ? `${fieldIds.url}-error` : fieldIds.hint"
        />
        <FieldError
          :id="`${fieldIds.url}-error`"
          :message="errors.altUrl"
        />
      </div>
    </fieldset>
    <div>
      <label
        :for="fieldIds.store"
        class="label"
      >{{ translate('giftForm.altStore') }}<RequiredMark :is-required="false" /></label>
      <input
        :id="fieldIds.store"
        v-model="form.altStore"
        class="input"
        maxlength="80"
        :disabled="locks.altStore"
        :list="fieldIds.stores"
        :placeholder="translate('giftForm.storePh')"
        :aria-invalid="!!errors.altStore"
        :aria-describedby="fieldIds.hint"
      >
      <datalist :id="fieldIds.stores">
        <option
          v-for="store in storeSuggestions"
          :key="store"
          :value="store"
        />
      </datalist>
      <FieldError :message="errors.altStore" />
    </div>
  </div>
</template>
