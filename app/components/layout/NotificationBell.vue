<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import type { AppNotification } from '#shared/contracts/notification'
import { describeNotificationText } from '#shared/domain/notification-texts'
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'
import { useNotificationFeed } from '~/composables/notification-feed'
import { useOwnPaths } from '~/composables/own-paths'
import { useSession } from '~/composables/session'
import type { LottiePlayerHandle } from '~/utils/lottie/lottie-player-handle'

/**
 * In-app notifications (split invitations, released reservations, changes to gifts one gives, add-options reminders).
 * The bell is in the bar only while something is new (16.4), and rings when it arrives (and on hover); the account
 * menu opens the same panel at any time. Loaded after mounting and refreshed every 2 minutes while the tab is visible.
 * 16.9.0: with something new it is bigger, glows gold, swings now and then and its count pings.
 */
const REFRESH_INTERVAL_MS = TUNING.appComponentsLayoutNotificationBell.REFRESH_INTERVAL_MS
const MARK_READ_DELAY_MS = TUNING.appComponentsLayoutNotificationBell.MARK_READ_DELAY_MS
const MAX_BADGE_COUNT = TUNING.appComponentsLayoutNotificationBell.MAX_BADGE_COUNT

const { translate, formatShortDateTime } = useI18n()
const { isMember } = useSession()
const { buildOwnPagePath } = useOwnPaths()
const { notifications, unreadCount, isPanelOpen: isOpen, refreshNotifications, markAllRead } = useNotificationFeed()
const root = ref<HTMLElement | null>(null)
const bellPlayer = ref<LottiePlayerHandle | null>(null)
const menuId = useId()
const isBellShown = computed(() => unreadCount.value > 0 || isOpen.value)
let refreshTimer: ReturnType<typeof setInterval> | undefined

onClickOutside(root, () => {
  isOpen.value = false
}, { ignore: ['[data-opens-notifications]'] })

async function refreshAndRing(): Promise<void> {
  if (await refreshNotifications()) await nextTick(() => bellPlayer.value?.playSegment(null, false))
}

function playBellOnHover(event: PointerEvent): void {
  if (event.pointerType === 'mouse') bellPlayer.value?.playSegment(null, false)
}

function describeNotification(notification: AppNotification): string {
  return describeNotificationText(notification, translate)
}

function findNotificationTarget(notification: AppNotification): string {
  if (notification.kind === 'split_invite') return PAGE_PATHS.home
  if (notification.kind === 'options_reminder') return buildOwnPagePath('list')
  return buildOwnPagePath('reservations')
}

watch(isOpen, (isNowOpen) => {
  if (isNowOpen) setTimeout(() => void markAllRead(), MARK_READ_DELAY_MS)
})
onMounted(() => {
  void refreshAndRing()
  refreshTimer = setInterval(() => {
    if (document.visibilityState === 'visible') void refreshAndRing()
  }, REFRESH_INTERVAL_MS)
})
onBeforeUnmount(() => clearInterval(refreshTimer))
</script>

<template>
  <div
    v-if="isMember"
    ref="root"
    class="sm:relative"
    :class="{ hidden: !isBellShown }"
    @keydown.esc="isOpen = false"
  >
    <button
      v-if="isBellShown"
      type="button"
      class="btn btn-ghost btn-icon relative ln-pop-in rounded-full"
      :class="{ 'ln-bell-alert': unreadCount > 0 }"
      :aria-label="unreadCount ? translate('notif.buttonUnread', { count: unreadCount }) : translate('notif.button')"
      :aria-expanded="isOpen"
      :aria-controls="menuId"
      @click="isOpen = !isOpen"
      @pointerenter="playBellOnHover"
    >
      <LottiePlayer
        ref="bellPlayer"
        name="bell"
        :autoplay="false"
        :loop="false"
        :still="0"
        :class="unreadCount > 0 ? 'size-9' : 'size-7'"
      />
      <span
        v-if="unreadCount"
        class="ln-bell-badge-ping absolute -right-1 -top-1 z-10 grid min-w-6 place-items-center rounded-full border-2 border-white bg-berry-600 px-1 text-xs font-extrabold text-white shadow-md ln-pop-in dark:border-night"
        aria-hidden="true"
      >{{ unreadCount > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : unreadCount }}</span>
    </button>
    <Transition name="menu">
      <div
        v-show="isOpen"
        :id="menuId"
        class="glass-strong ln-pop absolute inset-x-0 top-full z-50 mt-2 origin-top p-2 sm:inset-x-auto sm:right-0 sm:w-80 sm:origin-top-right"
      >
        <p class="px-3 py-2 font-bold">
          {{ translate('notif.title') }}
        </p>
        <ul
          v-if="notifications.length"
          class="grid max-h-[min(60vh,28rem)] gap-1 overflow-y-auto overscroll-contain"
        >
          <li
            v-for="notification in notifications"
            :key="notification.id"
          >
            <NuxtLink
              :to="findNotificationTarget(notification)"
              class="block rounded-xl px-3 py-2 hover:bg-primary-soft"
              :class="notification.read ? 'text-muted' : 'font-semibold'"
              @click="isOpen = false"
            >
              <span class="block">{{ describeNotification(notification) }}</span>
              <span class="block text-xs text-muted">{{ formatShortDateTime(notification.createdAt) }}</span>
            </NuxtLink>
          </li>
        </ul>
        <p
          v-else
          class="px-3 pb-3 text-sm text-muted"
        >
          {{ translate('notif.empty') }}
        </p>
      </div>
    </Transition>
  </div>
</template>
