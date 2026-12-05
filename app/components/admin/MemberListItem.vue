<script setup lang="ts">
import type { AdminAccountView } from '#shared/contracts/admin'
import { PAGE_PATHS } from '#shared/constants/routes'
import type { MemberAction } from '~/composables/member-admin-actions'
import { useI18n } from '~/composables/i18n'

/** One account in the admin's list. */
defineProps<{ member: AdminAccountView, isBusy: boolean }>()
const emit = defineEmits<{ act: [action: MemberAction], impersonate: [], remove: [] }>()
const { translate, formatShortDate, formatShortDateTime } = useI18n()
</script>

<template>
  <li class="glass grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 p-3 sm:gap-3 sm:p-4">
    <UserAvatar
      :name="member.name || member.username"
      :url="member.avatarUrl"
      size="lg"
    />
    <div class="grid min-w-0 gap-1.5 sm:gap-2">
      <div class="flex flex-wrap items-center gap-1.5 sm:gap-2">
        <NuxtLink
          :to="`${PAGE_PATHS.adminUsers}/${member.id}`"
          class="break-words text-lg font-bold hover:underline"
        >
          {{ member.hasName ? member.name : member.nickname || member.username }}
        </NuxtLink>
        <span class="text-muted">{{ member.username }}</span>
        <MemberStatusChips :member="member" />
      </div>
      <p class="text-sm text-muted">
        {{ member.email || translate('admin.users.noEmail') }} · {{ translate('admin.users.created', { date: formatShortDate(member.createdAt) }) }}<span v-if="member.lastLoginAt"> · {{ translate('admin.users.lastLogin', { date: formatShortDateTime(member.lastLoginAt) }) }}</span> · {{ translate('admin.users.gifts', { count: member.giftCount }) }}
      </p>
    </div>
    <MemberActionButtons
      class="col-span-2"
      :member="member"
      :is-busy="isBusy"
      @act="action => emit('act', action)"
      @impersonate="emit('impersonate')"
      @remove="emit('remove')"
    >
      <NuxtLink
        :to="`${PAGE_PATHS.adminUsers}/${member.id}`"
        class="btn btn-ghost btn-sm"
      >
        {{ translate('admin.users.edit') }}
      </NuxtLink>
    </MemberActionButtons>
  </li>
</template>
