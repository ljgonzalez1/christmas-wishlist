<script setup lang="ts">
import { buildMemberPath } from '#shared/constants/routes'
import type { UpcomingBirthday } from '~/composables/member-home'
import { useI18n } from '~/composables/i18n'

/** Birthdays in the next weeks, soonest first. */
defineProps<{ birthdays: UpcomingBirthday[] }>()
const { translate, formatDayMonth } = useI18n()
</script>

<template>
  <section class="card">
    <h2 class="section-title">
      {{ translate('home.birthdays') }}
    </h2>
    <ul class="mt-2 flex flex-wrap gap-1.5 sm:mt-3 sm:gap-2">
      <li
        v-for="birthday in birthdays"
        :key="birthday.member.id"
        class="min-w-0"
      >
        <NuxtLink
          :to="buildMemberPath(birthday.member.publicId)"
          class="glass-soft flex items-center gap-2 px-2.5 py-1.5 font-semibold hover:bg-surface sm:px-3 sm:py-2"
        >
          <UserAvatar
            :name="birthday.member.name"
            :url="birthday.member.avatarUrl"
            size="sm"
          />
          <span class="min-w-0">{{ birthday.member.nickname || birthday.member.name }} · {{ formatDayMonth(birthday.member.birthdayDay ?? 1, birthday.member.birthdayMonth ?? 1) }} ·
            <strong>{{ birthday.daysLeft === 0 ? translate('home.birthdayToday') : translate('home.birthdayIn', { count: birthday.daysLeft }) }}</strong></span>
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>
