<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { describeTakeChoice } from '#shared/domain/gift-units'
import { useGiftActions } from '~/composables/gift-actions'
import { useI18n } from '~/composables/i18n'
import { useOverMaximumConfirmation } from '~/composables/over-maximum'
import { useSiteSettings } from '~/composables/site-settings'

/**
 * Reserving: an item's units (every free one by default; fewer only when the owner and the admin allow it) or a
 * gift card for an amount of at least its minimum (above its maximum, after confirming). Taking more units later
 * adds them to the viewer's own.
 */
const props = defineProps<{ gift: Gift }>()
const { translate, formatMoney } = useI18n()
const { reserveGift } = useGiftActions()
const { confirmAmount } = useOverMaximumConfirmation()
const settings = useSiteSettings()
const fieldIds = { units: useId(), amount: useId(), hint: useId() }
const choice = computed(() => {
  const { quantity, free, held, partialOk } = props.gift.units
  if (free === null) return null
  return describeTakeChoice({ quantity, reservedTotal: quantity - free, heldByViewer: held }, { quantityMode: settings.value.quantityMode, partialOk })
})
const units = ref(choice.value?.preset ?? 1)
const amount = ref<number | null>(null)
const amountError = ref('')
watch(choice, next => (units.value = next?.preset ?? 1))
const isCard = computed(() => props.gift.kind === 'giftcard')
const isHolding = computed(() => props.gift.units.held > 0)

async function submitTake(): Promise<void> {
  if (isCard.value) {
    const range = props.gift.giftCard
    if (!range || amount.value === null || amount.value < range.min) {
      amountError.value = translate('validation.giftcardAmount', { min: formatMoney(range?.min), max: formatMoney(range?.max) })
      return
    }
    amountError.value = ''
    if (!(await confirmAmount(amount.value, range.max))) return
    await reserveGift(props.gift, { amount: amount.value })
    return
  }
  if (!choice.value) return
  await reserveGift(props.gift, { quantity: Math.min(choice.value.max, Math.max(choice.value.min, Math.round(units.value))) })
}
</script>

<template>
  <form
    v-if="choice"
    method="post"
    class="glass-soft grid gap-3 p-4"
    novalidate
    @submit.prevent="submitTake"
  >
    <p>{{ isHolding ? translate('giftDetail.takeMoreLead', { free: choice.max }) : translate('giftDetail.reserveLead', { owner: gift.ownerName }) }}</p>
    <div v-if="isCard">
      <label
        :for="fieldIds.amount"
        class="label"
      >{{ translate('giftDetail.cardAmount') }}<RequiredMark :is-required="true" /></label>
      <MoneyInput
        :id="fieldIds.amount"
        v-model="amount"
        required
        :describedby="fieldIds.hint"
        :invalid="!!amountError"
      />
      <p
        :id="fieldIds.hint"
        class="hint"
      >
        {{ translate('validation.giftcardAmount', { min: formatMoney(gift.giftCard?.min), max: formatMoney(gift.giftCard?.max) }) }}
      </p>
      <FieldError :message="amountError" />
    </div>
    <div v-else-if="choice.min < choice.max">
      <label
        :for="fieldIds.units"
        class="label"
      >{{ translate('giftDetail.unitsQuestion') }}<RequiredMark :is-required="true" /></label>
      <UnitsStepper
        :id="fieldIds.units"
        v-model="units"
        :min="choice.min"
        :max="choice.max"
      />
      <p class="hint">
        {{ translate('validation.unitsChoice', { min: choice.min, max: choice.max }) }}
      </p>
    </div>
    <p
      v-else-if="choice.max > 1"
      class="hint"
    >
      {{ translate('giftDetail.takesAll', { count: choice.max }) }}
    </p>
    <button
      type="submit"
      class="btn btn-primary w-full sm:w-fit"
    >
      {{ isHolding ? translate('giftDetail.takeMore') : translate('giftDetail.reserveBig') }}
    </button>
  </form>
</template>
