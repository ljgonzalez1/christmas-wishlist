<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'

/** Public pages: logo, language and theme (sm+), "Sign in" always visible; ☰ on phones for the rest. */
const { translate } = useI18n()
</script>

<template>
  <LayoutShell>
    <template #header>
      <TopBar
        :label="translate('nav.mainNav')"
        :is-sticky="false"
      >
        <BrandLink
          :to="PAGE_PATHS.home"
          :label="translate('nav.goHome')"
          name-class="text-[1.2rem] max-[340px]:hidden sm:text-[1.35rem]"
        />
        <div class="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          <LangSwitcher class="hidden sm:block" />
          <ThemeToggle class="hidden sm:inline-flex" />
          <NuxtLink
            :to="PAGE_PATHS.signIn"
            class="btn btn-primary btn-sm h-10 whitespace-nowrap sm:h-11"
          >
            {{ translate('nav.login') }}
          </NuxtLink>
          <MenuButton class="sm:hidden" />
        </div>
      </TopBar>
    </template>
    <slot />
  </LayoutShell>
</template>
