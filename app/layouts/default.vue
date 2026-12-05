<script setup lang="ts">
import { useBudgetStatusLoader } from '~/composables/budget-status'
import { useSession } from '~/composables/session'

/** Members' layout (also seen by the admin while acting as a member). */
const { account } = useSession()
// The budget marker of the navigation, rendered on the server with the page
useBudgetStatusLoader()
</script>

<template>
  <LayoutShell
    root-class="portrait-phone:pb-[calc(3.5rem+env(safe-area-inset-bottom))] landscape-phone:pl-16"
    main-class="container-app flex-1 py-2 sm:py-6"
  >
    <template #header>
      <ImpersonationBanner />
      <AppHeader />
      <ChristmasLights class="text-fg" />
      <AnnouncementBar />
    </template>
    <slot />
    <template #after>
      <MemberNav />
      <ClientOnly>
        <RefreshIndicator />
      </ClientOnly>
      <template v-if="account">
        <GiftFormModal />
        <GiftRequestModal />
        <GiftDetailModal />
        <GiftGroupModal />
        <GiftSetModal />
        <ClientOnly>
          <GlobalDropZone />
          <GiftReminderHost />
        </ClientOnly>
      </template>
    </template>
  </LayoutShell>
</template>
