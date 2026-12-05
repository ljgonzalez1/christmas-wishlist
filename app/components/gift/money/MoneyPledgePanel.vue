<script setup lang="ts">
import type { Gift, MoneyRequest } from '#shared/contracts/gift'
import { useGiftActions } from '~/composables/gift-actions'
import { useI18n } from '~/composables/i18n'
import { useOverMaximumConfirmation } from '~/composables/over-maximum'
import { useSiteSettings } from '~/composables/site-settings'

/**
 * A money gift for everybody but its owner: each person picks their own amount (slider within the range, or typed:
 * never under the minimum, above the maximum after confirming); giving never shrinks the range for the others, and
 * taking it back removes only this person's part.
 */
const props = defineProps<{ gift: Gift, money: MoneyRequest }>()
const { translate, formatMoney } = useI18n()
const { submitPledge, releasePledge } = useGiftActions()
const { confirmAmount } = useOverMaximumConfirmation()
const settings = useSiteSettings()
const fieldIds = { slider: useId(), amount: useId(), note: useId(), shared: useId(), error: useId() }
const amount = ref<number | null>(props.money.myPledge?.amount ?? props.money.max)
const note = ref(props.money.myPledge?.note ?? '')
const isSaving = ref(false)
const NOTE_MAX_LENGTH = 500
const SLIDER_STOPS = 100

/** A round step of about a hundredth of the range (typing still allows any amount). */
const sliderStep = computed(() => Math.max(1, 10 ** Math.floor(Math.log10(Math.max(1, (props.money.max - props.money.min) / SLIDER_STOPS)))))
/** Never under the minimum; above the maximum is allowed after confirming (see savePledge) */
const isInRange = computed(() => amount.value !== null && amount.value >= props.money.min)
const rangeText = computed(() => translate('giftDetail.moneyRange', { min: formatMoney(props.money.min), max: formatMoney(props.money.max) }))
const sliderValue = computed({
  get: () => Math.min(props.money.max, amount.value ?? props.money.min),
  set: (value: number) => { amount.value = Number(value) },
})

async function savePledge(): Promise<void> {
  if (!isInRange.value || amount.value === null) return
  if (!(await confirmAmount(amount.value, props.money.max))) return
  isSaving.value = true
  try {
    await submitPledge(props.gift, amount.value, note.value.trim())
  }
  finally {
    isSaving.value = false
  }
}
</script>

<template>
  <form
    method="post"
    class="glass-soft grid gap-4 p-4"
    novalidate
    @submit.prevent="savePledge"
  >
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <p class="font-bold">
        💵 {{ rangeText }}
      </p>
      <p
        v-if="money.myPledge"
        class="rounded-full bg-ok/15 px-3 py-1 text-sm font-bold text-ok"
      >
        {{ translate('giftDetail.myPledge', { amount: formatMoney(money.myPledge.amount) }) }}
      </p>
    </div>
    <p
      :id="fieldIds.shared"
      class="flex items-start gap-2 rounded-xl border border-gold-400/70 bg-gold-300/15 px-3 py-2 text-sm font-semibold"
    >
      <span aria-hidden="true">🤝</span>{{ translate('giftDetail.moneyShared') }}
    </p>
    <div class="grid items-center gap-3 sm:grid-cols-[1fr_11rem]">
      <div>
        <label
          :for="fieldIds.slider"
          class="sr-only"
        >{{ translate('giftDetail.pledgeSlider') }}</label>
        <input
          :id="fieldIds.slider"
          v-model.number="sliderValue"
          type="range"
          class="w-full accent-berry-600"
          :min="money.min"
          :max="money.max"
          :step="sliderStep"
          :aria-valuetext="formatMoney(sliderValue)"
          :aria-describedby="fieldIds.shared"
        >
        <div
          class="hint flex justify-between"
          aria-hidden="true"
        >
          <span>{{ formatMoney(money.min) }}</span><span>{{ formatMoney(money.max) }}</span>
        </div>
      </div>
      <div>
        <label
          :for="fieldIds.amount"
          class="label"
        >{{ translate('giftDetail.pledgeAmount') }}<RequiredMark :is-required="true" /></label>
        <MoneyInput
          :id="fieldIds.amount"
          v-model="amount"
          required
          :invalid="!isInRange"
          :describedby="isInRange ? fieldIds.shared : fieldIds.error"
        />
      </div>
    </div>
    <p
      v-if="!isInRange"
      :id="fieldIds.error"
      class="field-error"
      role="alert"
    >
      {{ translate('giftDetail.pledgeOutOfRange', { min: formatMoney(money.min), max: formatMoney(money.max) }) }}
    </p>
    <div>
      <label
        :for="fieldIds.note"
        class="label"
      >{{ translate('giftDetail.pledgeNote') }}<RequiredMark :is-required="false" /></label>
      <input
        :id="fieldIds.note"
        v-model="note"
        class="input"
        :maxlength="NOTE_MAX_LENGTH"
        :placeholder="translate('giftDetail.pledgeNotePh')"
      >
    </div>
    <p
      v-if="money.otherPledges"
      class="hint"
    >
      {{ translate('giftDetail.otherPledges', { count: money.otherPledges }) }}
    </p>
    <div class="flex flex-wrap gap-2">
      <button
        type="submit"
        class="btn btn-primary"
        :disabled="!isInRange || isSaving"
      >
        <span
          v-if="isSaving"
          class="spinner"
          aria-hidden="true"
        />{{ money.myPledge ? translate('giftDetail.pledgeSave') : translate('giftDetail.pledge') }}
      </button>
      <button
        v-if="money.myPledge && settings.allowRelease"
        type="button"
        class="btn btn-danger"
        @click="releasePledge(gift)"
      >
        {{ translate('giftDetail.unpledge') }}
      </button>
    </div>
  </form>
</template>
