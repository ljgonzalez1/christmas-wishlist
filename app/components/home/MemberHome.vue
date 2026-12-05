<script setup lang="ts">
import type { OwnAccount } from '#shared/contracts/account'
import { PAGE_PATHS } from '#shared/constants/routes'
import { useGiftEditorDialog } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useMemberHome } from '~/composables/member-home'
import { useOwnPaths } from '~/composables/own-paths'
import { useSiteSettings } from '~/composables/site-settings'
import { useSummaryData } from '~/composables/summary-data'

/**
 * The member's home: quick actions, countdown, pending split invitations, the season at a glance with the way to the
 * summary table (16.10.0), birthdays, family and budget (no "share my list" since 16.4).
 */
defineProps<{ account: OwnAccount }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const { openGiftCreation } = useGiftEditorDialog()
const { otherMembers, upcomingBirthdays } = useMemberHome()
const { figures, budget, refreshGiving } = useSummaryData('home')
const { buildOwnPagePath } = useOwnPaths()
const ownListPath = computed(() => buildOwnPagePath('list'))
const summaryPath = computed(() => buildOwnPagePath('summary'))
</script>

<template>
  <div class="grid gap-3 sm:gap-6">
    <section class="glass grid gap-3 p-3 sm:gap-5 sm:p-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center">
      <div class="grid gap-2 sm:gap-3">
        <h1 class="title-display flex items-center gap-2 text-fluid-h1">
          <span class="min-w-0">{{ translate('home.hello', { name: account.nickname || account.name }) }}</span>
          <LottiePlayer
            name="bell"
            class="size-10 shrink-0 sm:size-14"
            :speed="0.6"
          />
        </h1>
        <div class="flex flex-wrap gap-1.5 sm:gap-2">
          <button
            type="button"
            class="btn btn-primary"
            @click="openGiftCreation()"
          >
            {{ translate('home.quickRequest') }}
          </button>
          <NuxtLink
            :to="ownListPath"
            class="btn btn-ghost"
          >
            {{ translate('home.quickMyList') }}
          </NuxtLink>
          <NuxtLink
            :to="PAGE_PATHS.explore"
            class="btn btn-ghost"
          >
            {{ translate('home.quickExplore') }}
          </NuxtLink>
          <NuxtLink
            :to="summaryPath"
            class="btn btn-ghost"
          >
            <LottieIcon name="table" />{{ translate('home.quickSummary') }}
          </NuxtLink>
        </div>
      </div>
      <div class="glass-soft p-3 sm:p-4">
        <p class="mb-1 text-center text-sm font-bold uppercase tracking-wider text-muted">
          {{ translate('home.countdownTitle') }}
        </p>
        <Countdown :month-day="settings.eventDate" />
      </div>
    </section>
    <PendingInvites />
    <HomeSummaryCard
      :figures="figures"
      :budget="budget"
      :summary-path="summaryPath"
    />
    <ClientOnly>
      <InviteCard only-when-available />
    </ClientOnly>
    <UpcomingBirthdays
      v-if="upcomingBirthdays.length"
      :birthdays="upcomingBirthdays"
    />
    <FamilyGrid :members="otherMembers" />
    <BudgetCard
      :summary="budget"
      @updated="refreshGiving()"
    />
  </div>
</template>
