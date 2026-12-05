<script setup lang="ts">
import type { AdminAccountView } from '#shared/contracts/admin'
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'
import { useMemberAdminActions } from '~/composables/member-admin-actions'
import { MEMBER_STATUS_FILTERS, useMemberDirectory } from '~/composables/member-directory'

/** Member accounts: filter, search, create, approve/reject, block, password e-mails, sessions, act as, edit, delete. */
definePageMeta({ layout: 'admin' })
const { translate } = useI18n()
useHead(() => ({ title: translate('admin.users.title') }))
const searchFieldId = useId()
const isCreating = ref(false)
const { status, search, members, refreshMembers } = await useMemberDirectory()
const { busyMemberId, applyMemberAction, deleteMemberAccount, impersonateMemberAccount } = useMemberAdminActions(() => refreshMembers())
const statusOptions = computed(() => MEMBER_STATUS_FILTERS.map(filter => ({ value: filter, label: translate(`admin.users.${filter}`) })))

async function openCreatedMember(account: AdminAccountView): Promise<void> {
  isCreating.value = false
  await navigateTo(`${PAGE_PATHS.adminUsers}/${account.id}`)
}
</script>

<template>
  <div class="grid gap-3 sm:gap-5">
    <div class="flex flex-wrap items-end justify-between gap-2 sm:gap-3">
      <PageHeader :title="translate('admin.users.title')" />
      <button
        type="button"
        class="btn btn-primary"
        @click="isCreating = true"
      >
        <LottieIcon name="plus" /> {{ translate('admin.create.button') }}
      </button>
    </div>
    <CreateUserModal
      :open="isCreating"
      @close="isCreating = false"
      @created="openCreatedMember"
    />
    <div class="glass grid gap-2 p-2 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-3 sm:p-3">
      <SegmentedTabs
        v-model="status"
        class="!p-0 shadow-none"
        :options="statusOptions"
      />
      <div>
        <label
          :for="searchFieldId"
          class="sr-only"
        >{{ translate('admin.users.searchAria') }}</label>
        <input
          :id="searchFieldId"
          v-model="search"
          type="search"
          class="input"
          :placeholder="translate('admin.users.searchPh')"
        >
      </div>
    </div>
    <ul
      v-if="members.length"
      class="grid gap-2 sm:gap-3"
    >
      <MemberListItem
        v-for="member in members"
        :key="member.id"
        :member="member"
        :is-busy="busyMemberId === member.id"
        @act="action => applyMemberAction(member, action)"
        @impersonate="impersonateMemberAccount(member)"
        @remove="deleteMemberAccount(member)"
      />
    </ul>
    <EmptyState
      v-else
      :text="translate('admin.users.empty')"
    />
  </div>
</template>
