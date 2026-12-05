<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import type { Gift } from '#shared/contracts/gift'
import { useI18n } from '~/composables/i18n'
import { useReservationService } from '~/composables/services'
import { useSiteSettings } from '~/composables/site-settings'
import { useToast } from '~/composables/toast'
import { readFailureMessage } from '~/utils/failure-message'

/**
 * "Let the recipient know it's me", off by default. Turning it on opens a dialog that explains what it means and
 * only enables "Reveal" after a short countdown (so nobody does it by accident). It can be turned off at any
 * time. The administrator can disable revealing for the whole site.
 */
const props = defineProps<{ gift: Gift, isRevealed: boolean }>()
const emit = defineEmits<{ updated: [gift: Gift] }>()
const { translate, describeGiftName } = useI18n()
const reservationService = useReservationService()
const toast = useToast()
const settings = useSiteSettings()
const WAIT_SECONDS = TUNING.appComponentsGiftRevealToggle.WAIT_SECONDS
const isDialogOpen = ref(false)
const secondsLeft = ref(0)
const isSaving = ref(false)
let countdownTimer: ReturnType<typeof setInterval> | undefined

function startCountdown(): void {
  secondsLeft.value = WAIT_SECONDS
  clearInterval(countdownTimer)
  countdownTimer = setInterval(() => {
    secondsLeft.value = Math.max(0, secondsLeft.value - 1)
    if (!secondsLeft.value) clearInterval(countdownTimer)
  }, 1000)
}

async function saveRevealChoice(isRevealing: boolean): Promise<void> {
  isSaving.value = true
  try {
    const request = isRevealing ? { reveal: true, confirm: true as const } : { reveal: false }
    emit('updated', await reservationService.chooseGiverReveal(props.gift.id, request))
    toast.showSuccess(translate(isRevealing ? 'reveal.revealed' : 'reveal.hidden', { owner: props.gift.ownerName }))
    isDialogOpen.value = false
  }
  catch (error) {
    toast.showError(readFailureMessage(error, translate('common.unknownError')))
  }
  finally {
    isSaving.value = false
  }
}

function changeReveal(isOn: boolean): void {
  if (!isOn) {
    void saveRevealChoice(false)
    return
  }
  isDialogOpen.value = true
  startCountdown()
}

function cancelReveal(): void {
  clearInterval(countdownTimer)
  isDialogOpen.value = false
}

onBeforeUnmount(() => clearInterval(countdownTimer))
</script>

<template>
  <div class="grid gap-2">
    <SettingSwitch
      :model-value="isRevealed"
      :label="translate('reveal.toggle', { owner: gift.ownerName })"
      :hint="settings.allowGiverReveal ? translate('reveal.hint') : translate('reveal.disabledByAdmin')"
      :disabled="isSaving || (!settings.allowGiverReveal && !isRevealed)"
      @update:model-value="changeReveal"
    />
    <BaseModal
      :open="isDialogOpen"
      :title="translate('reveal.modalTitle')"
      size="sm"
      @close="cancelReveal"
    >
      <div class="grid gap-3">
        <LottiePlayer
          name="heart"
          :loop="false"
          class="mx-auto size-20"
        />
        <p>{{ translate('reveal.body1', { owner: gift.ownerName, gift: describeGiftName(gift) }) }}</p>
        <ul class="grid list-disc gap-1 pl-5 text-sm text-muted">
          <li>{{ translate('reveal.body2') }}</li>
          <li>{{ translate('reveal.body3') }}</li>
          <li>{{ translate('reveal.body4') }}</li>
        </ul>
      </div>
      <template #footer>
        <button
          type="button"
          class="btn btn-ghost"
          @click="cancelReveal"
        >
          {{ translate('common.cancel') }}
        </button>
        <button
          type="button"
          class="btn btn-primary min-w-44"
          :disabled="secondsLeft > 0 || isSaving"
          @click="saveRevealChoice(true)"
        >
          <span
            v-if="secondsLeft > 0"
            aria-live="polite"
          >{{ translate('reveal.wait', { seconds: secondsLeft }) }}</span>
          <span v-else>{{ translate('reveal.confirm') }}</span>
        </button>
      </template>
    </BaseModal>
  </div>
</template>
