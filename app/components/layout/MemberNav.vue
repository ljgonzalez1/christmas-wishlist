<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { useI18n } from '~/composables/i18n'
import { useNavigationLinks, useSideMenuOpen } from '~/composables/navigation'

/**
 * Phone navigation. Portrait: a slim bar at the bottom edge (thumb reach) with four main sections and "More"
 * (opens the side drawer). Landscape phones: a narrow rail on the left. Larger screens use the top bar. CSS only
 * (media queries), so it is identical in server rendering. A marker of a section left for "More" (16.10.0: the
 * budget's, now that the summary takes a place) shows on "More".
 */
const { translate } = useI18n()
const { memberLinks, isLinkActive } = useNavigationLinks()
const isSideMenuOpen = useSideMenuOpen()
const MAIN_LINK_COUNT = TUNING.appComponentsLayoutMemberNav.MAIN_LINK_COUNT
const mainLinks = computed(() => memberLinks.value.slice(0, MAIN_LINK_COUNT))
const moreMarker = computed(() => memberLinks.value.slice(MAIN_LINK_COUNT).find(link => link.marker)?.marker ?? null)
const ITEM_CLASSES = 'flex h-full min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-center text-[0.68rem] font-bold leading-tight transition-colors'
</script>

<template>
  <nav
    :aria-label="translate('nav.bottomNav')"
    class="fixed z-40 hidden portrait-phone:inset-x-0 portrait-phone:bottom-0 portrait-phone:block landscape-phone:inset-y-0 landscape-phone:left-0 landscape-phone:block"
  >
    <ul
      class="glass grid gap-0.5 p-1 portrait-phone:grid-cols-5 portrait-phone:rounded-b-none portrait-phone:border-b-0 portrait-phone:pb-[max(0.25rem,env(safe-area-inset-bottom))] landscape-phone:h-full landscape-phone:w-16 landscape-phone:grid-rows-5 landscape-phone:content-center landscape-phone:rounded-l-none landscape-phone:border-l-0 landscape-phone:pl-[max(0.25rem,env(safe-area-inset-left))]"
    >
      <li
        v-for="link in mainLinks"
        :key="link.to"
        class="min-w-0"
      >
        <NuxtLink
          :to="link.to"
          :class="[ITEM_CLASSES, isLinkActive(link) ? 'bg-surface-strong text-primary shadow-sm' : 'text-fg']"
          :aria-current="isLinkActive(link) ? 'page' : undefined"
        >
          <span class="relative inline-flex">
            <LottieIcon
              :name="link.icon"
              class="text-xl"
            />
            <BudgetMarker
              v-if="link.marker"
              :marker="link.marker"
              floating
            />
          </span>
          <span class="w-full truncate">{{ link.label }}</span>
        </NuxtLink>
      </li>
      <li class="min-w-0">
        <button
          type="button"
          :class="[ITEM_CLASSES, 'w-full text-fg']"
          :aria-expanded="isSideMenuOpen"
          aria-haspopup="dialog"
          @click="isSideMenuOpen = true"
        >
          <span class="relative inline-flex">
            <span
              aria-hidden="true"
              class="text-lg leading-none"
            >☰</span>
            <BudgetMarker
              v-if="moreMarker"
              :marker="moreMarker"
              floating
            />
          </span>
          <span class="w-full truncate">{{ translate('nav.more') }}</span>
        </button>
      </li>
    </ul>
  </nav>
</template>
