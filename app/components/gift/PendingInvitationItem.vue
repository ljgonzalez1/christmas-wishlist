<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import type { PendingSplitInvitation } from '#shared/contracts/split'
import { useGiftListVersion } from '~/composables/gift-dialogs'
import { useInvitationAnswer, type SplitAction } from '~/composables/invitation-answer'
import { useSplitService } from '~/composables/services'

/** One pending invitation of the in-app list: answering it refreshes every gift list once the result was shown. */
const props = defineProps<{ invitation: PendingSplitInvitation }>()
const splitService = useSplitService()
const { invalidateGiftLists } = useGiftListVersion()
const { isBusy, errorMessage, outcome, runAnswer } = useInvitationAnswer()
const RESULT_VISIBLE_MS = TUNING.appComponentsGiftPendingInvitationItem.RESULT_VISIBLE_MS

async function answerInvitation(action: SplitAction, shareBasisPoints: number | null): Promise<void> {
  await runAnswer(action, () => splitService.answerInvitation(props.invitation.id, { action, ...(shareBasisPoints === null ? {} : { shareBasisPoints }) }))
  if (outcome.value) setTimeout(invalidateGiftLists, RESULT_VISIBLE_MS)
}
</script>

<template>
  <InvitationCard
    :invitation="invitation"
    :is-busy="isBusy"
    :error-message="errorMessage"
    :outcome="outcome"
    @answer="answerInvitation"
  />
</template>
