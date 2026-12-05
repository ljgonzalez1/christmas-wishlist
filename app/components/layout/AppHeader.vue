<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import { useGiftEditorDialog } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useNavigationLinks } from '~/composables/navigation'

/**
 * Members' top bar. Wide screens: logo, the sections inline, request a gift, notifications (only while some are
 * new), theme, the photo (→ profile) and the gear (the account menu). Narrower screens keep what matters and move the
 * rest to the side drawer. Menus open as overlays: the bar never changes size. The sections' row scrolls sideways
 * when it must; its links' focus ring is drawn inside them, so nothing sticks out of the bar (16.4).
 */
const { translate } = useI18n()
const { openGiftCreation } = useGiftEditorDialog()
const { memberLinks, isLinkActive, budgetMarker } = useNavigationLinks()
</script>

<template>
  <TopBar :label="translate('nav.mainNav')">
    <MenuButton
      class="portrait-phone:hidden landscape-phone:hidden lg:hidden"
      :marker="budgetMarker"
    />
    <BrandLink
      :to="PAGE_PATHS.home"
      :label="translate('nav.goHome')"
      name-class="text-[1.12rem] max-[359px]:hidden sm:text-[1.3rem] lg:hidden xl:block"
    />
    <ul class="ln-nav-row no-scrollbar ml-1 hidden min-w-0 flex-1 items-center gap-0.5 overflow-x-auto lg:flex">
      <li
        v-for="link in memberLinks"
        :key="link.to"
        class="shrink-0"
      >
        <NuxtLink
          :to="link.to"
          class="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-bold transition-colors hover:bg-primary-soft"
          :class="isLinkActive(link) ? 'bg-surface-strong ring-1 ring-gold-400/70 ring-inset' : ''"
          :aria-current="isLinkActive(link) ? 'page' : undefined"
        >
          <LottieIcon :name="link.icon" />{{ link.label }}
          <BudgetMarker
            v-if="link.marker"
            :marker="link.marker"
          />
        </NuxtLink>
      </li>
    </ul>
    <div class="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
      <button
        type="button"
        class="btn btn-primary h-10 min-h-10 px-3 sm:h-11 sm:min-h-11"
        :aria-label="translate('nav.requestGift')"
        :title="translate('nav.requestGift')"
        @click="openGiftCreation()"
      >
        <LottieIcon
          name="plus"
          class="text-lg"
        />
        <span class="hidden whitespace-nowrap 2xl:inline">{{ translate('nav.requestGift') }}</span>
      </button>
      <NotificationBell />
      <ThemeToggle class="hidden lg:inline-flex" />
      <AccountMenu />
    </div>
  </TopBar>
</template>
