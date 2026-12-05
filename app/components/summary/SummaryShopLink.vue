<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/** "View" on the shop's page (a new tab, nothing about the site sent along), or a dash without a link (16.10.0). */
defineProps<{ url: string | null, name: string }>()
const { translate } = useI18n()
</script>

<template>
  <a
    v-if="url"
    :href="url"
    target="_blank"
    rel="noopener noreferrer nofollow"
    class="link whitespace-nowrap"
    :aria-label="translate('summary.linkViewOf', { name })"
  >{{ translate('summary.linkView') }} ↗</a>
  <span
    v-else
    class="text-muted"
  >{{ translate('summary.noDetails') }}</span>
</template>
