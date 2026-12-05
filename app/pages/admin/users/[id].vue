<script setup lang="ts">
import type { AdminAccountView } from '#shared/contracts/admin'
import { PAGE_PATHS } from '#shared/constants/routes'
import { isUuid } from '#shared/text/identifiers'
import { useI18n } from '~/composables/i18n'
import { useMemberAdminActions } from '~/composables/member-admin-actions'
import { useAdminMemberService } from '~/composables/services'
import { loadPageData } from '~/utils/page-data'

/** One member account: every field (except the username) and the same actions as in the list. */
definePageMeta({ layout: 'admin' })
const { translate } = useI18n()
const memberService = useAdminMemberService()
const memberId = String(useRoute().params.id ?? '')
if (!isUuid(memberId)) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
const { data: member, error } = await useAsyncData(`admin-member-${memberId}`, () => loadPageData(() => memberService.fetchMember(memberId)))
if (error.value || !member.value) throw createError({ statusCode: 404, statusMessage: 'Not Found', fatal: true })
useHead(() => ({ title: translate('admin.userEdit.title', { username: member.value?.username ?? '' }) }))

/** After an action the account comes back updated; null means it is gone (rejected or deleted). */
async function showActionResult(updated: AdminAccountView | null): Promise<void> {
  if (updated) member.value = updated
  else await navigateTo(PAGE_PATHS.adminUsers)
}

const { busyMemberId, applyMemberAction, deleteMemberAccount, impersonateMemberAccount } = useMemberAdminActions(showActionResult)
</script>

<template>
  <div
    v-if="member"
    class="grid gap-3 sm:gap-5"
  >
    <NuxtLink
      :to="PAGE_PATHS.adminUsers"
      class="link w-fit text-sm"
    >
      {{ translate('admin.userEdit.back') }}
    </NuxtLink>
    <PageHeader
      :title="translate('admin.userEdit.title', { username: member.username })"
      :lead="translate('admin.userEdit.status', { status: translate(`userStatus.${member.status}`) })"
    />
    <MemberActionButtons
      :member="member"
      :is-busy="busyMemberId === member.id"
      @act="action => applyMemberAction(member!, action)"
      @impersonate="impersonateMemberAccount(member!)"
      @remove="deleteMemberAccount(member!)"
    />
    <ClientOnly>
      <MemberInvitationCard
        :member-id="member.id"
        :is-active="member.status === 'active'"
      />
    </ClientOnly>
    <MemberAccountEditor v-model="member" />
  </div>
</template>
