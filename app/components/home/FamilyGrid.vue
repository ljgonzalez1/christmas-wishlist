<script setup lang="ts">
import type { FamilyMember } from '#shared/contracts/account'
import { buildMemberPath } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'

/** Everyone else in the family, each with how many of their gifts are still free. */
defineProps<{ members: FamilyMember[] }>()
const { translate } = useI18n()
</script>

<template>
  <section class="card">
    <h2 class="section-title">
      {{ translate('home.family') }}
    </h2>
    <p class="mt-1 text-muted">
      {{ translate('home.familyHint') }}
    </p>
    <ul
      v-if="members.length"
      class="mt-3 grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2 sm:mt-4 sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] sm:gap-3"
    >
      <li
        v-for="member in members"
        :key="member.id"
      >
        <NuxtLink
          :to="buildMemberPath(member.publicId)"
          class="glass-soft flex h-full flex-col items-center gap-1.5 p-3 text-center transition hover:-translate-y-0.5 hover:bg-surface sm:gap-2 sm:p-4"
        >
          <UserAvatar
            :name="member.name"
            :url="member.avatarUrl"
            size="lg"
          />
          <span class="w-full break-words font-bold leading-tight">{{ member.nickname || member.name }}</span>
          <span class="chip">{{ translate('home.available', { count: member.availableCount ?? 0 }) }}</span>
        </NuxtLink>
      </li>
    </ul>
    <EmptyState
      v-else
      class="mt-3"
      :text="translate('home.noFamily')"
    />
  </section>
</template>
