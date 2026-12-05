<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useSession } from '~/composables/session'

/**
 * "/": the public landing or the member's home, chosen on the server from the session (no flicker, identical
 * hydration). The admin never lands here (the route guard sends it to its panel).
 */
definePageMeta({ layout: false })
const { translate } = useI18n()
const { account } = useSession()
useHead(() => ({ title: account.value ? translate('nav.home') : undefined }))
</script>

<template>
  <NuxtLayout :name="account ? 'default' : 'landing'">
    <MemberHome
      v-if="account"
      :account="account"
    />
    <LandingView v-else />
  </NuxtLayout>
</template>
