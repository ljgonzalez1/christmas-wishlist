<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useInstallDialogOpen } from '~/composables/pwa'

/** "Install app" dialog, opened from the drawer, the account menu or the install hint. */
const { translate } = useI18n()
const isOpen = useInstallDialogOpen()
</script>

<template>
  <BaseModal
    :open="isOpen"
    :title="translate('install.title')"
    size="md"
    @close="isOpen = false"
  >
    <InstallAppCard embedded />
  </BaseModal>
</template>
