<script setup lang="ts">
import type { GiftRequestState } from '~/composables/gift-request'
import { useGiftFieldModes } from '~/composables/gift-field-modes'
import { useI18n } from '~/composables/i18n'
import type { DraftEntry } from '~/utils/gift-request/draft'

/**
 * 16.14.1: in a request of several gifts (a pack, several gift cards), a gift card in one screen: which card
 * (company, link, category; in a pack whether it is essential), how its amount is set and how much it is wanted; its
 * description folded at the end (open by itself when the admin asks for it, when it has something or is wrong).
 */
const props = defineProps<{ state: GiftRequestState, entry: DraftEntry, errors: Record<string, string> }>()
const { translate } = useI18n()
const { isShown, isRequired, isRecommended } = useGiftFieldModes(() => 'giftcard')
const values = toRef(props.entry, 'values')
const mustOpen = computed(() => isRequired('notes') || isRecommended('notes') || !!props.errors.notes || !!values.value.notes.trim())
</script>

<template>
  <RequestCardInfoStep
    :state="state"
    :entry="entry"
    :errors="errors"
  />
  <RequestAmountFields
    :entry="entry"
    :errors="errors"
  />
  <PriorityPicker
    v-model="values.priority"
    compact
    class="md:col-span-2"
  />
  <RequestMoreDetails
    v-if="isShown('notes')"
    :summary="translate('giftRequest.moreDetails', { list: translate('giftRequest.detailWord.notes') })"
    :must-open="mustOpen"
  >
    <RequestNotesField
      :entry="entry"
      :errors="errors"
      kind="giftcard"
    />
  </RequestMoreDetails>
</template>
