<script setup lang="ts">
import type { IconDefinition } from '@fortawesome/fontawesome-common-types'

/**
 * A Font Awesome Free icon (CC BY 4.0, credited on the About page) drawn as inline SVG from its definition: no
 * font, no runtime, the same markup on the server and in the browser, and it inherits the text colour and size.
 * Decorative by default; give `title` when the icon alone carries meaning.
 */
const props = defineProps<{ icon: IconDefinition, title?: string }>()
const viewBox = computed(() => `0 0 ${props.icon.icon[0]} ${props.icon.icon[1]}`)
const paths = computed(() => {
  const data = props.icon.icon[4]
  return Array.isArray(data) ? data : [data]
})
</script>

<template>
  <svg
    class="ln-fa"
    :viewBox="viewBox"
    :role="title ? 'img' : undefined"
    :aria-hidden="title ? undefined : 'true'"
    focusable="false"
  >
    <title v-if="title">{{ title }}</title>
    <path
      v-for="(data, index) in paths"
      :key="index"
      :d="data"
      fill="currentColor"
    />
  </svg>
</template>
