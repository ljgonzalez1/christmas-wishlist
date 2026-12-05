<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import type { Gift, GiftReservation } from '#shared/contracts/gift'
import { useI18n } from '~/composables/i18n'
import { useSplitInvitationForm } from '~/composables/split-invitation-form'

/** The reserver invites registered people (picked by photo and name) to share the gift. */
const props = defineProps<{ gift: Gift, reservation: GiftReservation }>()
const emit = defineEmits<{ updated: [gift: Gift] }>()
const { translate, formatMoney, formatShare } = useI18n()
const form = useSplitInvitationForm(toRef(props, 'gift'), updated => emit('updated', updated))
const { selectedPublicIds, isFull, pickableMembers, isSuggesting, suggestedBasisPoints, expiresInDays, maxDays, expiryPreview, message, isSending } = form
const { fieldErrors } = form.errors
const MIN_SUGGESTION = TUNING.appComponentsGiftSplitInviteForm.MIN_SUGGESTION
const daysId = useId()
const messageId = useId()
const suggestionMax = computed(() => Math.max(MIN_SUGGESTION, props.reservation.freeBasisPoints))
const suggestedAmount = computed(() => Math.round(((props.gift.price ?? 0) * suggestedBasisPoints.value) / 10000))
const daysFillPercent = computed(() => (maxDays.value > 1 ? ((expiresInDays.value - 1) / (maxDays.value - 1)) * 100 : 100))

onMounted(() => void form.loadFamily())
</script>

<template>
  <form
    method="post"
    class="glass-soft grid gap-4 p-4"
    novalidate
    @submit.prevent="form.sendInvitations"
  >
    <p class="text-sm text-muted">
      {{ translate('split.help') }}
    </p>
    <InviteePicker
      :members="pickableMembers"
      :selected="selectedPublicIds"
      :is-full="isFull"
      :error="fieldErrors.invitee || fieldErrors.invitees"
      @toggle="form.toggleInvitee"
    />
    <div class="grid gap-2">
      <label class="flex items-center gap-2 font-semibold">
        <input
          v-model="isSuggesting"
          type="checkbox"
          class="size-5 accent-berry-600"
        >
        {{ translate('split.suggest') }}
      </label>
      <div
        v-if="isSuggesting"
        class="flex items-center gap-3"
      >
        <input
          v-model.number="suggestedBasisPoints"
          type="range"
          :min="MIN_SUGGESTION"
          :max="suggestionMax"
          step="100"
          class="ln-range flex-1"
          :style="{ '--fill': `${(suggestedBasisPoints / suggestionMax) * 100}%` }"
          :aria-label="translate('split.suggest')"
          :aria-valuetext="formatShare(suggestedBasisPoints)"
        >
        <span class="w-36 text-right font-semibold tabular-nums">{{ formatShare(suggestedBasisPoints) }} · {{ formatMoney(suggestedAmount) }}</span>
      </div>
    </div>
    <div>
      <label
        :for="daysId"
        class="label"

        data-no-mark
      >{{ translate('split.expiresIn', { count: expiresInDays }) }}</label>
      <input
        :id="daysId"
        v-model.number="expiresInDays"
        type="range"
        min="1"
        :max="maxDays"
        step="1"
        class="ln-range w-full"
        :style="{ '--fill': `${daysFillPercent}%` }"
        :aria-valuetext="translate('split.expiresIn', { count: expiresInDays })"
      >
      <p class="hint">
        {{ translate('split.expiresHint', { date: expiryPreview }) }}
      </p>
      <FieldError :message="fieldErrors.expiresInDays" />
    </div>
    <div>
      <label
        :for="messageId"
        class="label"
      >{{ translate('split.message') }}<RequiredMark :is-required="false" /></label>
      <textarea
        :id="messageId"
        v-model="message"
        class="input"
        maxlength="300"
        :placeholder="translate('split.messagePh')"
      />
    </div>
    <button
      type="submit"
      class="btn btn-primary w-full sm:w-fit"
      :disabled="isSending || !selectedPublicIds.length"
    >
      <span
        v-if="isSending"
        class="spinner"
      />{{ translate('split.send') }}
    </button>
    <RequiredLegend class="col-span-full" />
  </form>
</template>
