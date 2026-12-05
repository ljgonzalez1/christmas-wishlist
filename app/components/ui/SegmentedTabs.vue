<script setup lang="ts" generic="TValue extends string">
import type { TabOption } from '~/utils/tab-option'

/** A small row of tabs (role=tablist); the parent shows the matching panel. */
const selected = defineModel<TValue>({ required: true })
defineProps<{ options: TabOption<TValue>[] }>()
</script>

<template>
  <div
    class="glass flex w-fit max-w-full flex-wrap gap-1 p-1"
    role="tablist"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      role="tab"
      class="btn btn-sm"
      :class="selected === option.value ? 'bg-surface-strong shadow-sm' : ''"
      :aria-selected="selected === option.value"
      @click="selected = option.value"
    >
      {{ option.label }}
    </button>
  </div>
</template>
