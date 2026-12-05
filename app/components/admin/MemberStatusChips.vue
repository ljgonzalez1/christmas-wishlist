<script setup lang="ts">
import type { AdminAccountView } from '#shared/contracts/admin'
import type { UserStatus } from '#shared/constants/statuses'
import { useI18n } from '~/composables/i18n'

/** Status, pending password change and "created by the admin". */
defineProps<{ member: AdminAccountView }>()
const { translate } = useI18n()
const STATUS_CLASSES: Record<UserStatus, string> = { pending: 'border-gold-400 bg-gold-400/15 text-warn', active: 'border-ok/40 text-ok', blocked: 'border-bad/40 text-bad' }
</script>

<template>
  <span
    class="chip"
    :class="STATUS_CLASSES[member.status]"
  >{{ translate(`userStatus.${member.status}`) }}</span>
  <span
    v-if="member.mustChangePassword"
    class="chip"
  >{{ translate('admin.users.mustChange') }}</span>
  <span
    v-if="member.createdByAdmin"
    class="chip"
  >{{ translate('admin.users.createdByAdmin') }}</span>
</template>
