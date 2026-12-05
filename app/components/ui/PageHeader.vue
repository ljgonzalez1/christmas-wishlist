<script setup lang="ts">
defineProps<{ title: string, lead?: string | null }>()
</script>

<template>
  <div class="flex flex-wrap items-end justify-between gap-2 sm:mb-2 sm:gap-3">
    <div class="min-w-0">
      <h1 class="title-display text-fluid-h1">
        {{ title }}
      </h1>
      <p
        v-if="lead"
        class="mt-1 max-w-prose text-muted"
      >
        {{ lead }}
      </p>
    </div>
    <div
      v-if="$slots.actions"
      class="flex flex-wrap gap-2"
    >
      <slot name="actions" />
    </div>
  </div>
</template>
