<script setup lang="ts">
import { isReadOnlyConnection, useConnectionState } from '~/composables/connectivity'
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'
import { useNavigationLinks } from '~/composables/navigation'
import { useInstallDialogOpen, usePwa } from '~/composables/pwa'
import { useSession } from '~/composables/session'
import { useSiteSettings } from '~/composables/site-settings'

/**
 * Contents of the side drawer: the account, every section (member or admin), language, theme, "install app" and
 * sign out. On phones and tablets this is where everything that does not fit in the top bar lives.
 */
const emit = defineEmits<{ close: [] }>()
const { translate, siteName } = useI18n()
const { account, isAdmin, impersonator, signOut } = useSession()
/** 16.13.0: offline or in maintenance there is no "sign out" (it could not reach the server; the session stays) */
const connection = useConnectionState()
const isReadOnly = computed(() => isReadOnlyConnection(connection.value))
const { memberLinks, memberExtraLinks, adminLinks, isLinkActive } = useNavigationLinks()
const settings = useSiteSettings()
const isInstallDialogOpen = useInstallDialogOpen()
const { isInstalled, isSupported } = usePwa()

const links = computed(() => {
  if (!account.value) return []
  return isAdmin.value ? adminLinks.value : [...memberLinks.value, ...memberExtraLinks.value]
})

function openInstallDialog(): void {
  emit('close')
  isInstallDialogOpen.value = true
}
</script>

<template>
  <div class="flex min-h-full flex-col gap-3">
    <div class="flex items-center gap-2.5 px-1">
      <AppLogo class="size-9 shrink-0" />
      <p class="title-display min-w-0 flex-1 truncate text-xl">
        {{ siteName }}
      </p>
      <button
        type="button"
        class="btn btn-ghost btn-icon"
        :aria-label="translate('common.close')"
        @click="emit('close')"
      >
        <LottieIcon name="close" />
      </button>
    </div>

    <div
      v-if="account"
      class="glass-soft flex items-center gap-3 p-2.5"
    >
      <UserAvatar
        :name="account.name"
        :url="account.avatarUrl"
        size="md"
      />
      <div class="min-w-0">
        <p class="truncate font-bold leading-tight">
          {{ account.name }}
        </p>
        <p class="truncate text-sm text-muted">
          {{ account.username }}<span v-if="impersonator"> · {{ translate('impersonation.short') }}</span>
        </p>
      </div>
    </div>

    <nav
      v-if="links.length"
      :aria-label="translate('nav.mainNav')"
    >
      <ul class="grid gap-0.5">
        <li
          v-for="link in links"
          :key="link.to"
        >
          <NuxtLink
            :to="link.to"
            class="flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold transition-colors hover:bg-primary-soft"
            :class="isLinkActive(link) ? 'bg-surface-soft text-primary' : ''"
            :aria-current="isLinkActive(link) ? 'page' : undefined"
          >
            <LottieIcon
              :name="link.icon"
              class="text-xl"
            />
            <span class="min-w-0 truncate">{{ link.label }}</span>
            <BudgetMarker
              v-if="link.marker"
              :marker="link.marker"
              class="ml-auto"
            />
          </NuxtLink>
        </li>
      </ul>
    </nav>
    <div
      v-else
      class="grid gap-2"
    >
      <NuxtLink
        :to="PAGE_PATHS.signIn"
        class="btn btn-primary w-full"
      >
        {{ translate('nav.login') }}
      </NuxtLink>
      <NuxtLink
        v-if="settings.registrationMode !== 'admin'"
        :to="PAGE_PATHS.createAccount"
        class="btn btn-contrast w-full"
      >
        {{ translate('landing.request') }}
      </NuxtLink>
    </div>

    <DrawerPreferences />

    <div class="mt-auto grid gap-1.5 border-t border-line-soft pt-3">
      <ClientOnly>
        <button
          v-if="!isInstalled && isSupported && settings.installButton"
          type="button"
          class="btn btn-ghost w-full justify-start"
          @click="openInstallDialog"
        >
          <LottieIcon name="phone" /> {{ translate('install.menu') }}
        </button>
      </ClientOnly>
      <NuxtLink
        :to="PAGE_PATHS.about"
        class="btn btn-ghost w-full justify-start"
      >
        <span aria-hidden="true">ℹ️</span> {{ translate('nav.about') }}
      </NuxtLink>
      <button
        v-if="account && !isReadOnly"
        type="button"
        class="btn w-full justify-start border border-bad/40 bg-bad/10 text-bad hover:bg-bad/20"
        @click="signOut"
      >
        <LottieIcon name="door" /> {{ translate('nav.logout') }}
      </button>
    </div>
  </div>
</template>
