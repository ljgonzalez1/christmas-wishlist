<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'
import { useOwnPaths } from '~/composables/own-paths'
import { usePwa } from '~/composables/pwa'
import { useSession } from '~/composables/session'
import { useSiteSettings } from '~/composables/site-settings'
import { listAccountMenuEntries } from '~/utils/account-menu'

/**
 * The account corner: the photo goes straight to the profile; the gear opens the account menu as an overlay under the
 * bar (full width on phones), so the bar never grows. One option per line, separated (16.4): the person's name, install
 * the app, notifications, profile, my list, theme, language, about and sign out (AccountMenuEntry). The gear turns and
 * the photo lifts on hover.
 */
const { account, isAdmin, isMember } = useSession()
const { translate } = useI18n()
const isOpen = ref(false)
const root = ref<HTMLElement | null>(null)
const menuId = useId()
const { isInstalled, isSupported } = usePwa()
const settings = useSiteSettings()
const route = useRoute()
const { buildOwnPagePath } = useOwnPaths()
const profilePath = computed(() => (isAdmin.value ? PAGE_PATHS.adminProfile : buildOwnPagePath('settings')))
/** Install only where it can happen (known after mounting: the server cannot tell) */
const isMounted = ref(false)
const entries = computed(() => listAccountMenuEntries({
  canInstall: isMounted.value && !isInstalled.value && isSupported.value && settings.value.installButton,
  isMember: isMember.value,
}))

onMounted(() => {
  isMounted.value = true
})
onClickOutside(root, () => {
  isOpen.value = false
})
watch(() => route.fullPath, () => {
  isOpen.value = false
})
</script>

<template>
  <div
    v-if="account"
    ref="root"
    class="flex items-center gap-0.5 sm:relative sm:gap-1"
    @keydown.esc="isOpen = false"
  >
    <NuxtLink
      :to="profilePath"
      class="ln-avatar-link grid size-10 place-items-center rounded-full sm:size-11"
      :aria-label="translate('nav.profileOf', { name: account.name })"
      :title="translate('nav.profile')"
    >
      <UserAvatar
        :name="account.name"
        :url="account.avatarUrl"
        size="md"
      />
    </NuxtLink>
    <button
      type="button"
      class="btn btn-ghost grid size-10 min-h-10 place-items-center rounded-full p-0 text-xl sm:size-11 sm:min-h-11"
      :aria-label="translate('nav.options')"
      :title="translate('nav.options')"
      :aria-expanded="isOpen"
      :aria-controls="menuId"
      aria-haspopup="menu"
      @click="isOpen = !isOpen"
    >
      <LottieIcon name="gear" />
    </button>
    <Transition name="menu">
      <div
        v-show="isOpen"
        :id="menuId"
        role="menu"
        class="glass-strong ln-pop absolute inset-x-0 top-full z-50 mt-2 max-h-[calc(100dvh-5rem)] origin-top overflow-y-auto overscroll-contain p-2 sm:inset-x-auto sm:right-0 sm:w-72 sm:origin-top-right"
      >
        <p class="truncate px-3 py-2 font-bold leading-tight">
          {{ account.name }}
        </p>
        <template
          v-for="entry in entries"
          :key="entry"
        >
          <div
            class="my-1 h-px bg-line-soft"
            role="separator"
          />
          <AccountMenuEntry
            :entry="entry"
            @close="isOpen = false"
          />
        </template>
      </div>
    </Transition>
  </div>
</template>
