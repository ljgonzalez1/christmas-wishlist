<script setup lang="ts">
/** One group of the settings (16.10.1): a card with its title, a short explanation and its fields. */
defineProps<{ title: string, lead?: string | null }>()
const titleId = useId()
</script>

<template>
  <section
    class="card grid gap-3 sm:gap-4"
    role="tabpanel"
    :aria-labelledby="titleId"
  >
    <div class="grid gap-1">
      <h2
        :id="titleId"
        class="section-title"
      >
        {{ title }}
      </h2>
      <p
        v-if="lead"
        class="max-w-prose text-pretty text-sm text-muted hyphens-manual"
      >
        {{ lead }}
      </p>
    </div>
    <slot />
  </section>
</template>
