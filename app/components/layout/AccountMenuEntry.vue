<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'
import { useLocalePreference } from '~/composables/locale-preference'
import { useNotificationFeed } from '~/composables/notification-feed'
import { useOwnPaths } from '~/composables/own-paths'
import { useInstallDialogOpen } from '~/composables/pwa'
import { useSession } from '~/composables/session'
import { isReadOnlyConnection, useConnectionState } from '~/composables/connectivity'
import type { AccountMenuEntry } from '~/utils/account-menu'
import { LANGUAGE_OPTIONS } from '~/utils/language-options'
import { readThemePreference, THEME_ICONS, THEME_PREFERENCES } from '~/utils/theme-options'

/**
 * One line of the account menu (AccountMenu). Theme and language change in place: the menu stays open and the bar's
 * theme button follows (automatic 💻 → light ☀️ → dark 🌙; Spanish ↔ English). The other lines close the menu.
 */
defineProps<{ entry: AccountMenuEntry }>()
const emit = defineEmits<{ close: [] }>()
const { isAdmin, signOut } = useSession()
/** 16.13.0: offline or in maintenance there is no "sign out" (it could not reach the server; the session stays) */
const connection = useConnectionState()
const canSignOut = computed(() => !isReadOnlyConnection(connection.value))
const { translate, language } = useI18n()
const { chooseLanguage } = useLocalePreference()
const { unreadCount, isPanelOpen } = useNotificationFeed()
const isInstallDialogOpen = useInstallDialogOpen()
const colorMode = useColorMode()
const { buildOwnPagePath } = useOwnPaths()
const ITEM_CLASSES = 'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left font-semibold transition-colors hover:bg-primary-soft'
const profilePath = computed(() => (isAdmin.value ? PAGE_PATHS.adminProfile : buildOwnPagePath('settings')))
const themePreference = computed(() => readThemePreference(colorMode.preference))
const currentLanguage = computed(() => LANGUAGE_OPTIONS.find(option => option.language === language.value) ?? LANGUAGE_OPTIONS[0]!)

function openInstallDialog(): void {
  emit('close')
  isInstallDialogOpen.value = true
}

function openNotifications(): void {
  emit('close')
  isPanelOpen.value = true
}

function selectNextTheme(): void {
  const nextIndex = (THEME_PREFERENCES.indexOf(themePreference.value) + 1) % THEME_PREFERENCES.length
  colorMode.preference = THEME_PREFERENCES[nextIndex]!
}

async function selectNextLanguage(): Promise<void> {
  const index = LANGUAGE_OPTIONS.findIndex(option => option.language === language.value)
  await chooseLanguage(LANGUAGE_OPTIONS[(index + 1) % LANGUAGE_OPTIONS.length]!.language)
}
</script>

<template>
  <button
    v-if="entry === 'install'"
    type="button"
    role="menuitem"
    :class="ITEM_CLASSES"
    @click="openInstallDialog"
  >
    <LottieIcon name="phone" />{{ translate('install.menu') }}
  </button>
  <button
    v-else-if="entry === 'notifications'"
    type="button"
    role="menuitem"
    data-opens-notifications
    :class="ITEM_CLASSES"
    @click="openNotifications"
  >
    <LottieIcon name="bell" /><span class="min-w-0 flex-1">{{ translate('notif.title') }}</span>
    <span
      v-if="unreadCount"
      class="grid min-w-5 place-items-center rounded-full bg-berry-600 px-1 text-[0.7rem] font-extrabold text-white"
    >{{ unreadCount }}</span>
  </button>
  <NuxtLink
    v-else-if="entry === 'profile'"
    role="menuitem"
    :to="profilePath"
    :class="ITEM_CLASSES"
    @click="emit('close')"
  >
    <LottieIcon name="user" />{{ translate('nav.profile') }}
  </NuxtLink>
  <NuxtLink
    v-else-if="entry === 'list'"
    role="menuitem"
    :to="buildOwnPagePath('list')"
    :class="ITEM_CLASSES"
    @click="emit('close')"
  >
    <LottieIcon name="gift" />{{ translate('nav.myList') }}
  </NuxtLink>
  <button
    v-else-if="entry === 'theme'"
    type="button"
    role="menuitem"
    :class="ITEM_CLASSES"
    :aria-label="`${translate('theme.change')}: ${translate(`theme.${themePreference}`)}`"
    @click="selectNextTheme"
  >
    <span
      class="grid size-[1.25em] shrink-0 place-items-center"
      aria-hidden="true"
    >{{ THEME_ICONS[themePreference] }}</span>
    <span class="min-w-0 flex-1">{{ translate('theme.menu') }}</span>
    <span class="text-sm font-normal text-muted">{{ translate(`theme.${themePreference}Short`) }}</span>
  </button>
  <button
    v-else-if="entry === 'language'"
    type="button"
    role="menuitem"
    :class="ITEM_CLASSES"
    :aria-label="translate('lang.button', { language: translate(`lang.${language}`) })"
    @click="selectNextLanguage"
  >
    <LottieIcon name="globe" />
    <span class="min-w-0 flex-1">{{ translate('lang.title') }}</span>
    <component
      :is="currentLanguage.flag"
      class="h-4 shrink-0"
      :class="currentLanguage.flagWidthClass"
    />
    <span
      class="text-sm font-normal text-muted"
      :lang="language"
    >{{ translate(`lang.${language}`) }}</span>
  </button>
  <NuxtLink
    v-else-if="entry === 'about'"
    role="menuitem"
    :to="PAGE_PATHS.about"
    :class="ITEM_CLASSES"
    @click="emit('close')"
  >
    <LottieIcon name="note" />{{ translate('nav.about') }}
  </NuxtLink>
  <button
    v-else-if="canSignOut"
    type="button"
    role="menuitem"
    class="text-bad hover:bg-bad/10"
    :class="ITEM_CLASSES"
    @click="signOut"
  >
    <LottieIcon name="door" />{{ translate('nav.logout') }}
  </button>
</template>
