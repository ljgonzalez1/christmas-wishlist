<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'

/** Sign-in, sign-up, the first-run setup and the e-mailed link pages: one centred card. */
const { translate } = useI18n()
</script>

<template>
  <LayoutShell main-class="container-app grid flex-1 place-items-start justify-center py-3 sm:py-10">
    <template #header>
      <header class="container-app relative flex items-center gap-2 pt-safe">
        <BrandLink
          :to="PAGE_PATHS.home"
          :label="translate('nav.goHome')"
          class="mt-2"
          name-class="text-[1.2rem] sm:text-[1.35rem]"
        />
        <div class="ml-auto mt-2 flex shrink-0 items-center gap-1 sm:gap-1.5">
          <LangSwitcher />
          <ThemeToggle />
        </div>
      </header>
    </template>
    <div class="glass w-full max-w-xl p-3 animate-float-in sm:p-8">
      <slot />
    </div>
  </LayoutShell>
</template>
