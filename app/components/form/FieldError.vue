<script setup lang="ts">
/**
 * The message under a field. The (empty) live region is always there, so a message that appears is read out
 * politely; the field points at it with aria-describedby (pass the same id).
 */
defineProps<{ message?: string | null, id?: string }>()
</script>

<template>
  <span
    :id="id"
    class="block"
    aria-live="polite"
  ><span
    v-if="message"
    class="field-error block"
  >{{ message }}</span></span>
</template>
