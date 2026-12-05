<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useSession } from '~/composables/session'
import { useSiteSettings } from '~/composables/site-settings'

/**
 * Member settings: profile, language and format, display and accessibility, install as an app, e-mail, password,
 * sessions, data and account. Any e-mail or password change signs out every device.
 */
const { translate } = useI18n()
useHead(() => ({ title: translate('nav.settings') }))
const { account, isImpersonating } = useSession()
const settings = useSiteSettings()
</script>

<template>
  <div
    v-if="account"
    class="grid gap-3 sm:gap-6"
  >
    <PageHeader :title="translate('settings.title')" />
    <FirstSignInWelcome />
    <ProfileSection :account="account" />
    <InviteCard v-if="!isImpersonating" />
    <LanguageSection />
    <PushSection v-if="!isImpersonating" />
    <DisplaySettings />
    <InstallAppCard v-if="settings.installButton" />
    <template v-if="!isImpersonating">
      <EmailSection :account="account" />
      <PasswordSection :account="account" />
    </template>
    <SessionsSection :is-read-only="isImpersonating" />
    <DataSection />
    <DeleteAccountSection v-if="!isImpersonating" />
  </div>
</template>
