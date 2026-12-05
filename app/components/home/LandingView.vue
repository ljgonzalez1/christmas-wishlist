<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import type { MessageKey } from '#shared/i18n/message-types'
import { useI18n } from '~/composables/i18n'
import { useLandingSessionCheck } from '~/composables/session-recovery'
import { useSiteSettings } from '~/composables/site-settings'

/** Public landing: sign in or request an account, the flip-clock countdown to Christmas and what the site does. */
const FEATURE_KEYS: MessageKey[] = ['landing.f1', 'landing.f2', 'landing.f3', 'landing.f4', 'landing.f5', 'landing.f6']
const { translate, language, siteName } = useI18n()
const settings = useSiteSettings()
const isInviteOpen = ref(false)
const siteDescription = computed(() => settings.value.site.description[language.value] || translate('landing.lead'))
// A session the page's server could not see (the API on another host): shown at once, or the sign-in form when it ended
useLandingSessionCheck()
</script>

<template>
  <div class="grid gap-4 sm:gap-8">
    <section class="glass mx-auto grid w-full max-w-3xl justify-items-center gap-3 px-3 py-5 text-center animate-float-in sm:gap-5 sm:px-10 sm:py-10">
      <AppLogo class="size-14 drop-shadow-xl sm:size-24" />
      <h1 class="title-display text-fluid-hero">
        <span class="bg-linear-to-r from-berry-500 via-gold-500 to-pine-500 bg-clip-text text-transparent">{{ siteName }}</span>
      </h1>
      <p class="max-w-prose text-muted sm:text-lg">
        {{ siteDescription }}
      </p>
      <p
        v-if="settings.maintenance"
        class="glass-soft border-warn/40 bg-warn/10 px-3 py-2 text-sm font-semibold"
      >
        {{ translate('maintenance.title') }} — {{ settings.maintenanceMessage || translate('maintenance.lead') }}
      </p>
      <div class="flex w-full flex-wrap justify-center gap-2 sm:gap-3">
        <NuxtLink
          :to="PAGE_PATHS.signIn"
          class="btn btn-primary min-w-36 px-6 sm:min-w-40 sm:px-7 sm:text-lg"
        >
          {{ translate('landing.login') }}
        </NuxtLink>
        <NuxtLink
          v-if="settings.registrationMode !== 'admin'"
          :to="PAGE_PATHS.createAccount"
          class="btn btn-contrast min-w-36 px-6 sm:min-w-40 sm:px-7 sm:text-lg"
        >
          {{ translate('landing.request') }}
        </NuxtLink>
      </div>
      <p
        v-if="settings.registrationMode === 'admin'"
        class="text-sm text-muted"
      >
        {{ translate('auth.registrationClosed') }}
      </p>
    </section>
    <section class="glass mx-auto w-full max-w-4xl px-2 py-5 sm:px-8 sm:py-7">
      <FlipClock />
    </section>
    <ul class="ln-stagger mx-auto grid w-full max-w-3xl gap-2 sm:grid-cols-2 sm:gap-3">
      <li
        v-for="featureKey in FEATURE_KEYS"
        :key="featureKey"
        class="glass-soft bg-surface p-3 font-semibold sm:p-4"
      >
        {{ translate(featureKey) }}
      </li>
    </ul>
    <div class="flex flex-wrap justify-center gap-2 text-center">
      <button
        type="button"
        class="btn btn-ghost"
        @click="isInviteOpen = true"
      >
        {{ translate('share.inviteFamily') }}
      </button>
      <NuxtLink
        :to="PAGE_PATHS.about"
        class="btn btn-ghost"
      >
        {{ translate('about.link') }}
      </NuxtLink>
    </div>
    <ShareModal
      :open="isInviteOpen"
      :path="PAGE_PATHS.createAccount"
      :title="translate('share.inviteTitle')"
      :text="translate('share.inviteText')"
      @close="isInviteOpen = false"
    />
  </div>
</template>
