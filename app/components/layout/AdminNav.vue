<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useNavigationLinks } from '~/composables/navigation'

/** Admin sections: a sticky side column on wide screens (lg+); below that they live in the side drawer (☰). */
const { translate } = useI18n()
const { adminLinks, isLinkActive } = useNavigationLinks()
</script>

<template>
  <nav :aria-label="translate('admin.panel')">
    <ul class="glass grid gap-0.5 p-1.5">
      <li
        v-for="link in adminLinks"
        :key="link.to"
      >
        <NuxtLink
          :to="link.to"
          class="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-bold transition-colors hover:bg-primary-soft"
          :class="isLinkActive(link) ? 'bg-surface-strong text-primary shadow-sm' : ''"
          :aria-current="isLinkActive(link) ? 'page' : undefined"
        >
          <LottieIcon
            :name="link.icon"
            class="text-lg"
          />
          <span class="min-w-0">{{ link.label }}</span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
