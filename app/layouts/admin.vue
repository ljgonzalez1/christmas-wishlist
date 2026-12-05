<script setup lang="ts">
import { APP_VERSION } from '#shared/constants/app'
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'
import { useSession } from '~/composables/session'
import { useSiteSettings } from '~/composables/site-settings'

/**
 * Administration layout: its own navigation (the admin is not a member and sees no lists). Sections in a sticky
 * side column from lg up; on smaller screens in the side drawer (☰), so the content gets the whole width. The
 * version running is always in sight (16.4): next to the title and at the bottom.
 */
const { translate } = useI18n()
const { account, signOut } = useSession()
const settings = useSiteSettings()
</script>

<template>
  <LayoutShell
    body-class="container-app flex flex-1 items-start gap-4 py-2 sm:py-6"
    main-class="min-w-0 flex-1"
  >
    <template #header>
      <TopBar>
        <MenuButton class="lg:hidden" />
        <BrandLink
          :to="PAGE_PATHS.admin"
          :label="translate('admin.panel')"
        >
          <span class="min-w-0 leading-tight">
            <span class="title-display block truncate text-[1.1rem] max-[380px]:hidden sm:text-[1.15rem]">{{ translate('meta.appName') }}</span>
            <span class="block truncate text-[0.7rem] font-bold uppercase tracking-wider text-primary">{{ translate('admin.title') }}</span>
          </span>
        </BrandLink>
        <span
          class="chip shrink-0 font-mono text-[0.7rem] font-bold"
          :title="translate('admin.versionRunning', { version: APP_VERSION })"
        ><span class="sr-only">{{ translate('admin.versionRunning', { version: APP_VERSION }) }}</span><span aria-hidden="true">v{{ APP_VERSION }}</span></span>
        <div class="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          <ThemeToggle class="hidden lg:inline-flex" />
          <AccountMenu />
        </div>
      </TopBar>
    </template>
    <template #before-main>
      <BackupJobPanel />
      <div
        v-if="settings.maintenance"
        class="container-app mt-2"
      >
        <p
          role="note"
          class="glass-soft border-warn/40 bg-warn/10 px-3 py-1.5 text-sm font-semibold"
        >
          {{ translate('maintenance.banner') }}
        </p>
      </div>
    </template>
    <template #aside>
      <AdminNav class="sticky top-24 hidden w-56 shrink-0 lg:block" />
    </template>
    <slot />
    <template #footer>
      <footer class="container-app py-4 text-center text-sm text-muted">
        <span>{{ translate('admin.versionRunning', { version: APP_VERSION }) }} · </span>
        <span v-if="account">{{ account.username }} · </span>
        <button
          type="button"
          class="link"
          @click="signOut"
        >
          {{ translate('nav.logout') }}
        </button>
      </footer>
    </template>
  </LayoutShell>
</template>
