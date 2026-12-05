<script setup lang="ts">
import type { MessageKey } from '#shared/i18n/message-types'
import type { ActiveReminder } from '#shared/contracts/reminders'
import { useGiftEditorDialog } from '~/composables/gift-dialogs'
import { useGiftReminders } from '~/composables/gift-reminders'
import { useI18n } from '~/composables/i18n'

/** The warning banner and the one-time modals of the reminder stage that applies now. */
type ModalNotice = ActiveReminder['pendingModals'][number]
const { translate } = useI18n()
const { openGiftCreation } = useGiftEditorDialog()
const { status, reminder, currentModal, isWarningShown, dismissCurrentModal } = useGiftReminders()

const MODAL_TITLE_KEYS: Record<ModalNotice, MessageKey> = {
  modal_few: 'reminders.fewTitle', modal_consequences: 'reminders.consequencesTitle', modal_unreachable: 'reminders.unreachableTitle',
}
const MODAL_BODY_KEYS: Record<ModalNotice, { shown: MessageKey, hidden: MessageKey }> = {
  modal_few: { shown: 'reminders.fewBody', hidden: 'reminders.fewBodyHidden' },
  modal_consequences: { shown: 'reminders.consequencesBody', hidden: 'reminders.consequencesBody' },
  modal_unreachable: { shown: 'reminders.unreachableBody', hidden: 'reminders.unreachableBodyHidden' },
}

const textParams = computed(() => ({
  days: status.value?.daysLeft ?? 0, count: status.value?.optionCount ?? 0, minimum: reminder.value?.minimumOptions ?? 0,
}))
const modalBody = computed(() => {
  if (!currentModal.value) return ''
  const keys = MODAL_BODY_KEYS[currentModal.value]
  return translate(reminder.value?.minimumOptions ? keys.shown : keys.hidden, textParams.value)
})

async function addGift(): Promise<void> {
  await dismissCurrentModal()
  openGiftCreation()
}
</script>

<template>
  <div
    v-if="isWarningShown"
    class="container-app pt-2"
    role="status"
  >
    <p class="glass-soft flex flex-wrap items-center gap-2 border-warn/50 bg-gold-400/10 p-2.5 text-sm font-semibold sm:p-3">
      <span class="grow">{{ translate(reminder?.minimumOptions ? 'reminders.warning' : 'reminders.warningHidden', textParams) }}</span>
      <button
        type="button"
        class="btn btn-primary btn-sm"
        @click="openGiftCreation()"
      >
        {{ translate('reminders.add') }}
      </button>
    </p>
  </div>
  <BaseModal
    :open="currentModal !== null"
    :title="currentModal ? translate(MODAL_TITLE_KEYS[currentModal]) : ''"
    size="sm"
    @close="dismissCurrentModal"
  >
    <div class="grid gap-3">
      <LottiePlayer
        name="gift"
        class="mx-auto size-20"
        :loop="false"
      />
      <p>{{ modalBody }}</p>
      <div class="actions justify-end">
        <button
          type="button"
          class="btn btn-ghost"
          @click="dismissCurrentModal"
        >
          {{ translate('reminders.later') }}
        </button>
        <button
          type="button"
          class="btn btn-primary"
          @click="addGift"
        >
          {{ translate('reminders.add') }}
        </button>
      </div>
    </div>
  </BaseModal>
</template>
