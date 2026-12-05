<script setup lang="ts">
import { KNOWN_STORES } from '#shared/constants/stores'
import { isQuestionShown } from '#shared/domain/gift-request-modes'
import { useGiftFieldModes } from '~/composables/gift-field-modes'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import type { GiftEditLocks } from '~/utils/gift-edit-locks'
import type { GiftFormValues } from '~/utils/gift-form-values'

/**
 * An ordinary gift's own fields: price (per unit), units, category, link (and its price with discount) or shop,
 * another link and shop (optional), variant and second hand. Each is disabled while the admin's rules lock it
 * (shared/domain/gift-edit-rules: fixed once saved, or kept once somebody took it).
 */
const props = withDefaults(defineProps<{ values: GiftFormValues, errors: Record<string, string>, savedQuantity: number | null, locks?: GiftEditLocks }>(), { locks: () => ({}) })
const { translate, siteLocaleProfile } = useI18n()
const fieldIds = { price: useId(), url: useId(), store: useId(), stores: useId(), variant: useId(), secondhand: useId() }
const storeSuggestions = computed(() => KNOWN_STORES[siteLocaleProfile.value.country])
const form = toRef(props, 'values')
const { isShown, isRequired, isRecommended } = useGiftFieldModes(() => 'item')
const settings = useSiteSettings()
/** 16.14.0: the admin may also hide the price with discount and the second shop (Pasos al pedir un regalo) */
const isSalePriceShown = computed(() => isQuestionShown(settings.value.giftRequestModes, 'salePrice'))
const isSecondStoreShown = computed(() => isQuestionShown(settings.value.giftRequestModes, 'secondStore'))
</script>

<template>
  <!-- display: contents keeps the grid; a disabled fieldset disables every field inside it -->
  <fieldset
    v-if="isShown('price')"
    class="contents"
    :disabled="locks.price"
  >
    <div>
      <label
        :for="fieldIds.price"
        class="label"
      >{{ form.quantity > 1 ? translate('giftForm.pricePerUnit') : translate('giftForm.price') }}<RequiredMark
        :is-required="isRequired('price')"
        :is-recommended="isRecommended('price')"
      /></label>
      <MoneyInput
        :id="fieldIds.price"
        v-model="form.price"
        :required="isRequired('price')"
        :invalid="!!errors.price"
        :describedby="errors.price ? `${fieldIds.price}-error` : undefined"
      />
      <FieldError
        :id="`${fieldIds.price}-error`"
        :message="errors.price"
      />
    </div>
  </fieldset>
  <fieldset
    class="contents"
    :disabled="locks.quantity"
  >
    <GiftQuantityFields
      :values="values"
      :errors="errors"
      :saved-quantity="savedQuantity"
    />
  </fieldset>
  <fieldset
    class="contents"
    :disabled="locks.category"
  >
    <CategoryField
      :values="values"
      :errors="errors"
      kind="item"
    />
  </fieldset>
  <template v-if="isShown('link')">
    <fieldset
      class="contents"
      :disabled="locks.link"
    >
      <div>
        <label
          :for="fieldIds.url"
          class="label"
        >{{ translate('giftForm.url') }}<RequiredMark
          :is-required="isRequired('link')"
          :is-recommended="isRecommended('link')"
        /></label>
        <LinkInput
          :id="fieldIds.url"
          v-model="form.url"
          :placeholder="translate('giftForm.urlPh')"
          :invalid="!!errors.url"
          :describedby="errors.url ? `${fieldIds.url}-error` : undefined"
        />
        <FieldError
          :id="`${fieldIds.url}-error`"
          :message="errors.url"
        />
      </div>
    </fieldset>
    <fieldset
      v-if="isShown('price') && isSalePriceShown"
      class="contents"
      :disabled="locks.salePrice"
    >
      <SalePriceField
        v-model="form.salePrice"
        :has-link="!!form.url.trim()"
        :error="errors.salePrice"
      />
    </fieldset>
    <div>
      <label
        :for="fieldIds.store"
        class="label"
      >{{ translate('giftForm.store') }}<RequiredMark
        :is-required="isRequired('link')"
        :is-recommended="isRecommended('link')"
      /></label>
      <input
        :id="fieldIds.store"
        v-model="form.store"
        class="input"
        maxlength="80"
        :disabled="locks.store"
        :list="fieldIds.stores"
        :placeholder="translate('giftForm.storePh')"
        :aria-invalid="!!errors.store"
      >
      <datalist :id="fieldIds.stores">
        <option
          v-for="store in storeSuggestions"
          :key="store"
          :value="store"
        />
      </datalist>
      <p
        v-if="isRequired('link')"
        class="hint"
      >
        {{ translate('giftForm.linkOrStoreHint') }}
      </p>
    </div>
    <AltStoreFields
      v-if="isSecondStoreShown"
      :values="values"
      :errors="errors"
      :locks="locks"
    />
  </template>
  <div
    v-if="isShown('variant')"
    class="md:col-span-2"
  >
    <label
      :for="fieldIds.variant"
      class="label"
    >{{ translate('giftForm.variant') }}<RequiredMark
      :is-required="isRequired('variant')"
      :is-recommended="isRecommended('variant')"
    /></label>
    <input
      :id="fieldIds.variant"
      v-model="form.variant"
      class="input"
      maxlength="120"
      :disabled="locks.variant"
      :required="isRequired('variant')"
      :placeholder="translate('giftForm.variantPh')"
      :aria-invalid="!!errors.variant"
    >
    <FieldError :message="errors.variant" />
  </div>
  <label
    :for="fieldIds.secondhand"
    class="flex items-center gap-2 font-semibold md:col-span-2"
  >
    <input
      :id="fieldIds.secondhand"
      v-model="form.secondhandOk"
      type="checkbox"
      class="size-5 accent-berry-600"
      :disabled="locks.secondhand"
    >
    {{ translate('giftForm.secondhand') }}
  </label>
</template>
