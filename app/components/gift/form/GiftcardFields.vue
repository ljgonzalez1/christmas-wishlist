<script setup lang="ts">
import { KNOWN_STORES } from '#shared/constants/stores'
import { useGiftFieldModes } from '~/composables/gift-field-modes'
import { useI18n } from '~/composables/i18n'
import type { GiftEditLocks } from '~/utils/gift-edit-locks'
import type { GiftFormValues } from '~/utils/gift-form-values'

/**
 * A gift card's own fields: the company or shop that issues it, its link (the company's site: the card takes its
 * colors and logo from there) and its category, as the admin configured them (and disabled while its rules lock them).
 */
const props = withDefaults(defineProps<{ values: GiftFormValues, errors: Record<string, string>, locks?: GiftEditLocks }>(), { locks: () => ({}) })
const { translate, siteLocaleProfile } = useI18n()
const fieldIds = { store: useId(), stores: useId(), url: useId() }
const storeSuggestions = computed(() => KNOWN_STORES[siteLocaleProfile.value.country])
const form = toRef(props, 'values')
const { isShown, isRequired, isRecommended } = useGiftFieldModes(() => 'giftcard')
</script>

<template>
  <div v-if="isShown('store')">
    <label
      :for="fieldIds.store"
      class="label"
    >{{ translate('giftForm.giftcardStore') }}<RequiredMark
      :is-required="isRequired('store')"
      :is-recommended="isRecommended('store')"
    /></label>
    <input
      :id="fieldIds.store"
      v-model="form.store"
      class="input"
      maxlength="80"
      :disabled="locks.store"
      :required="isRequired('store')"
      :list="fieldIds.stores"
      :placeholder="translate('giftForm.giftcardStorePh')"
      :aria-invalid="!!errors.store"
    >
    <datalist :id="fieldIds.stores">
      <option
        v-for="store in storeSuggestions"
        :key="store"
        :value="store"
      />
    </datalist>
    <FieldError :message="errors.store" />
  </div>
  <fieldset
    v-if="isShown('link')"
    class="contents"
    :disabled="locks.link"
  >
    <div>
      <label
        :for="fieldIds.url"
        class="label"
      >{{ translate('giftForm.giftcardUrl') }}<RequiredMark
        :is-required="isRequired('link')"
        :is-recommended="isRecommended('link')"
      /></label>
      <LinkInput
        :id="fieldIds.url"
        v-model="form.url"
        :required="isRequired('link')"
        :placeholder="translate('giftForm.urlPh')"
        :invalid="!!errors.url"
      />
      <FieldError :message="errors.url" />
    </div>
  </fieldset>
  <fieldset
    class="contents"
    :disabled="locks.category"
  >
    <CategoryField
      :values="values"
      :errors="errors"
      kind="giftcard"
    />
  </fieldset>
</template>
