<script setup lang="ts">
import type { DraftEntry } from '~/utils/gift-request/draft'

/**
 * 16.14.0: characteristics, details and preferences in one screen: size, color or model; the category; details that
 * help to get it right; how much it is wanted (1 to 3 stars, always asked) and whether second-hand will do.
 */
const props = defineProps<{ entry: DraftEntry, errors: Record<string, string>, place: string | null }>()
const values = toRef(props.entry, 'values')
</script>

<template>
  <RequestEntryHeader
    :entry="entry"
    :place="place"
  />
  <RequestItemDetailFields
    :entry="entry"
    :errors="errors"
  >
    <PriorityPicker
      v-model="values.priority"
      class="md:col-span-2"
    />
  </RequestItemDetailFields>
</template>
