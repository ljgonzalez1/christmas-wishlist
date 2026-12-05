<script setup lang="ts">
import type { GiftField } from '#shared/domain/gift-fields'
import { useGiftFieldModes } from '~/composables/gift-field-modes'
import { useI18n } from '~/composables/i18n'
import type { DraftEntry } from '~/utils/gift-request/draft'

/**
 * 16.14.1: in a request of several gifts (a pack, a list of options), where an item is bought and how much it is
 * wanted in one screen, its details folded at the end (they open by themselves when the admin asks for one, when
 * one has something or is wrong): one screen less for each item.
 */
const props = defineProps<{ entry: DraftEntry, errors: Record<string, string>, place: string | null }>()
const { translate } = useI18n()
const { isShown, isRequired, isRecommended } = useGiftFieldModes(() => 'item')
const values = toRef(props.entry, 'values')
const DETAIL_FIELDS = ['variant', 'category', 'notes'] as const satisfies readonly GiftField[]
const DETAIL_INPUTS = ['variant', 'categoryId', 'notes', 'secondhandOk']
const summary = computed(() => {
  const words = [...DETAIL_FIELDS.filter(field => isShown(field)), 'secondhand' as const].map(word => translate(`giftRequest.detailWord.${word}`))
  return translate('giftRequest.moreDetails', { list: words.join(', ') })
})
const mustOpen = computed(() => DETAIL_FIELDS.some(field => isRequired(field) || isRecommended(field))
  || DETAIL_INPUTS.some(input => !!props.errors[input])
  || !!values.value.variant.trim() || !!values.value.notes.trim() || !!values.value.categoryId || values.value.secondhandOk)
</script>

<template>
  <RequestItemStoreStep
    :entry="entry"
    :errors="errors"
    :place="place"
  />
  <PriorityPicker
    v-model="values.priority"
    compact
    class="md:col-span-2"
  />
  <RequestMoreDetails
    :summary="summary"
    :must-open="mustOpen"
  >
    <RequestItemDetailFields
      :entry="entry"
      :errors="errors"
    />
  </RequestMoreDetails>
</template>
