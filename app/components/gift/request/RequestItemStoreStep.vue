<script setup lang="ts">
import { KNOWN_STORES } from '#shared/constants/stores'
import { isQuestionShown } from '#shared/domain/gift-request-modes'
import { useGiftFieldModes } from '~/composables/gift-field-modes'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import type { DraftEntry } from '~/utils/gift-request/draft'

/**
 * 16.14.0: where it can be bought ("¿Dónde se puede comprar?" and "¿Hay otro lugar que lo venda?" in one screen): the
 * link and the shop, the estimated full price and the price with discount when it has one; another shop is added
 * right here (a second link and shop, "También en"). Each as the admin set it.
 */
const props = defineProps<{ entry: DraftEntry, errors: Record<string, string>, place: string | null }>()
const { translate, siteLocaleProfile } = useI18n()
const settings = useSiteSettings()
const { isShown, isRequired, isRecommended } = useGiftFieldModes(() => 'item')
const fieldIds = { url: useId(), store: useId(), stores: useId(), price: useId() }
const values = toRef(props.entry, 'values')
const storeSuggestions = computed(() => KNOWN_STORES[siteLocaleProfile.value.country])
const modes = computed(() => settings.value.giftRequestModes)
const isSalePriceShown = computed(() => isShown('price') && isQuestionShown(modes.value, 'salePrice'))
const isSecondStoreShown = computed(() => isShown('link') && isQuestionShown(modes.value, 'secondStore'))
const storeCount = computed(() => (props.entry.hasSecondStore ? 2 : 1))

function toggleSecondStore(isShownNow: boolean): void {
  // A second shop that is taken away again leaves nothing behind
  if (!isShownNow) Object.assign(props.entry.values, { altUrl: '', altStore: '' })
  Object.assign(props.entry, { hasSecondStore: isShownNow })
}
</script>

<template>
  <RequestEntryHeader
    :entry="entry"
    :place="place"
  />
  <template v-if="isShown('link')">
    <p
      v-if="isSecondStoreShown"
      class="hint md:col-span-2"
    >
      {{ translate('giftRequest.storesNote', { current: storeCount, max: 2 }) }}
    </p>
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
        v-model="values.url"
        :placeholder="translate('giftForm.urlPh')"
        :invalid="!!errors.url"
      />
      <FieldError :message="errors.url" />
    </div>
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
        v-model="values.store"
        class="input"
        maxlength="80"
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
      <FieldError :message="errors.store" />
    </div>
  </template>
  <div v-if="isShown('price')">
    <label
      :for="fieldIds.price"
      class="label"
    >{{ values.quantity > 1 ? translate('giftForm.pricePerUnit') : translate('giftForm.price') }}<RequiredMark
      :is-required="isRequired('price')"
      :is-recommended="isRecommended('price')"
    /></label>
    <MoneyInput
      :id="fieldIds.price"
      v-model="values.price"
      :required="isRequired('price')"
      :invalid="!!errors.price"
    />
    <FieldError :message="errors.price" />
  </div>
  <SalePriceField
    v-if="isSalePriceShown"
    v-model="values.salePrice"
    :has-link="!!values.url.trim()"
    :error="errors.salePrice"
  />
  <template v-if="isSecondStoreShown">
    <AltStoreFields
      v-if="entry.hasSecondStore"
      :values="values"
      :errors="errors"
    />
    <div class="md:col-span-2">
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        @click="toggleSecondStore(!entry.hasSecondStore)"
      >
        {{ entry.hasSecondStore ? translate('giftRequest.removeSecondStore') : translate('giftRequest.addSecondStore') }}<span
          v-if="!entry.hasSecondStore && modes.secondStore === 'recommended'"
          class="font-semibold text-gold-600 dark:text-gold-400"
        > ({{ translate('common.recommended') }})</span>
      </button>
    </div>
  </template>
</template>
