<script setup lang="ts">
import { faChevronDown } from '@fortawesome/free-solid-svg-icons'

/**
 * 16.14.1: the optional details of a gift folded at the end of a bigger screen (a request of several gifts). It opens
 * by itself when one of them is required or recommended, already has something, or is wrong; the person may open or
 * close it any time.
 */
const props = defineProps<{ summary: string, mustOpen: boolean }>()
const isOpen = ref(props.mustOpen)
watch(() => props.mustOpen, (mustOpen) => {
  if (mustOpen) isOpen.value = true
})

function syncOpen(event: Event): void {
  isOpen.value = (event.target as HTMLDetailsElement).open
}
</script>

<template>
  <details
    class="glass-soft group md:col-span-2"
    :open="isOpen"
    @toggle="syncOpen"
  >
    <summary class="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 font-semibold [&::-webkit-details-marker]:hidden">
      <span class="min-w-0 hyphens-none">{{ summary }}</span>
      <FaIcon
        :icon="faChevronDown"
        class="shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
      />
    </summary>
    <div class="grid gap-4 px-3 pb-3 md:grid-cols-2">
      <slot />
    </div>
  </details>
</template>
