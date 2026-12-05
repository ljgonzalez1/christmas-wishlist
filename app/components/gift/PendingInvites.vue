<script setup lang="ts">
import { useGiftListVersion } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useSplitService } from '~/composables/services'

/** Split invitations waiting for the signed-in member, answered right here (accounts without e-mail rely on it). */
const { translate } = useI18n()
const splitService = useSplitService()
const { version } = useGiftListVersion()
const { data: invitations } = await useAsyncData('split-pending', async () => (await splitService.listPendingInvitations()).items, {
  default: () => [], watch: [version],
})
</script>

<template>
  <section
    v-if="invitations.length"
    class="card grid gap-4 border-gold-400/50"
    :aria-label="translate('split.pendingTitle')"
  >
    <h2 class="section-title">
      {{ translate('split.pendingTitle') }}
    </h2>
    <PendingInvitationItem
      v-for="invitation in invitations"
      :key="invitation.id"
      :invitation="invitation"
    />
  </section>
</template>
