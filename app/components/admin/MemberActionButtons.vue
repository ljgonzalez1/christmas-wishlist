<script setup lang="ts">
import type { AdminAccountView } from '#shared/contracts/admin'
import type { MemberAction } from '~/composables/member-admin-actions'
import { useI18n } from '~/composables/i18n'

/** The buttons that fit the account's status (pending: approve/reject; otherwise password, sessions, block…). */
defineProps<{ member: AdminAccountView, isBusy: boolean }>()
const emit = defineEmits<{ act: [action: MemberAction], impersonate: [], remove: [] }>()
const { translate } = useI18n()
</script>

<template>
  <div class="flex flex-wrap gap-1.5 sm:gap-2">
    <template v-if="member.status === 'pending'">
      <button
        type="button"
        class="btn btn-success btn-sm"
        :disabled="isBusy"
        @click="emit('act', 'approve')"
      >
        {{ translate('admin.users.approve') }}
      </button>
      <button
        type="button"
        class="btn btn-danger btn-sm"
        :disabled="isBusy"
        @click="emit('act', 'reject')"
      >
        {{ translate('admin.users.reject') }}
      </button>
    </template>
    <template v-else>
      <template v-if="member.status === 'active'">
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          @click="emit('impersonate')"
        >
          {{ translate('admin.users.impersonate') }}
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          :disabled="isBusy"
          @click="emit('act', 'send_password_reset')"
        >
          {{ translate('admin.users.sendReset') }}
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          :disabled="isBusy"
          @click="emit('act', 'require_password_change')"
        >
          {{ translate('admin.users.requireChange') }}
        </button>
      </template>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :disabled="isBusy"
        @click="emit('act', 'revoke_sessions')"
      >
        {{ translate('admin.users.revoke') }}
      </button>
      <button
        v-if="member.status === 'active'"
        type="button"
        class="btn btn-danger btn-sm"
        :disabled="isBusy"
        @click="emit('act', 'block')"
      >
        {{ translate('admin.users.block') }}
      </button>
      <button
        v-else
        type="button"
        class="btn btn-success btn-sm"
        :disabled="isBusy"
        @click="emit('act', 'unblock')"
      >
        {{ translate('admin.users.unblock') }}
      </button>
    </template>
    <slot />
    <button
      type="button"
      class="btn btn-danger btn-sm"
      @click="emit('remove')"
    >
      {{ translate('admin.users.delete') }}
    </button>
  </div>
</template>
