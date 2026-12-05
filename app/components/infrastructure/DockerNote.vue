<script setup lang="ts">
/** "If you use Docker, leave these fields alone unless you know what you are doing", per screen. */
defineProps<{ message: string }>()
</script>

<template>
  <p
    class="flex items-start gap-2 rounded-xl border border-pine-500/40 bg-pine-500/10 px-3 py-2 text-sm"
    role="note"
  >
    <span aria-hidden="true">🐳</span>
    <span><strong>Docker:</strong> {{ message }}</span>
  </p>
</template>
