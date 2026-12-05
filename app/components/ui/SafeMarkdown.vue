<script setup lang="ts">
import { renderSafeMarkdown } from '~/utils/safe-markdown'

/** Text with basic formatting, never through v-html (see utils/safe-markdown.ts). Deterministic on both sides. */
const props = defineProps<{ text: string | null | undefined }>()
const RenderedMarkdown = () => renderSafeMarkdown(props.text)
</script>

<template>
  <div class="grid gap-2 leading-relaxed [&_a]:link [&_code]:rounded [&_code]:bg-surface-soft [&_code]:px-1 [&_ul]:list-disc [&_ul]:pl-5">
    <RenderedMarkdown />
  </div>
</template>
