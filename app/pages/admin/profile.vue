<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useSession } from '~/composables/session'

/**
 * The admin's own account: profile, username, e-mail and password (never dependent on e-mail) and display preferences.
 * Any e-mail or password change signs the admin out on every device.
 */
definePageMeta({ layout: 'admin' })
const { translate } = useI18n()
useHead(() => ({ title: translate('admin.nav.profile') }))
const { account } = useSession()
</script>

<template>
  <div
    v-if="account"
    class="grid gap-3 sm:gap-5"
  >
    <PageHeader
      :title="translate('admin.profile.title')"
      :lead="translate('admin.profile.lead')"
    />
    <FirstSignInWelcome />
    <AdminProfileSection :account="account" />
    <AdminUsernameSection :account="account" />
    <AdminEmailSection :account="account" />
    <AdminPasswordSection :account="account" />
    <DisplaySettings />
  </div>
</template>
