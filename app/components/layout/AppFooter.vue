<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

const { translate } = useI18n()
</script>

<template>
  <footer class="container-app py-5 text-center text-xs text-muted sm:py-8 sm:text-sm">
    {{ translate('meta.footer') }}
  </footer>
</template>
