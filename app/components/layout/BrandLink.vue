<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/** The logo and the site's name, linking to a home page (the panel's or the site's); the name can be replaced. */
withDefaults(defineProps<{ to: string, label: string, nameClass?: string }>(), { nameClass: '' })
const { siteName } = useI18n()
</script>

<template>
  <NuxtLink
    :to="to"
    class="flex min-w-0 shrink items-center gap-2 rounded-xl pr-1"
    :aria-label="label"
  >
    <AppLogo class="size-8 shrink-0 sm:size-9" />
    <slot>
      <span
        class="title-display block min-w-0 truncate"
        :class="nameClass"
      >{{ siteName }}</span>
    </slot>
  </NuxtLink>
</template>
