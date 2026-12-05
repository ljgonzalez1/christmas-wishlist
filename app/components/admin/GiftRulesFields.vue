<script setup lang="ts">
import type { SiteSettingsValues } from '~/composables/site-settings-form'
import { useI18n } from '~/composables/i18n'

/** Quantities on or off, gift cards in their company's colors, the highest amount and the starting maximums. */
const props = defineProps<{ values: SiteSettingsValues, fieldErrors: Record<string, string> }>()
const { translate } = useI18n()
const form = toRef(props, 'values')
const fieldIds = { maximum: useId(), money: useId(), giftcard: useId(), hint: useId() }
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2">
    <fieldset class="glass-soft p-2.5 sm:p-3">
      <legend class="px-1 font-bold">
        {{ translate('admin.settings.quantityTitle') }}
      </legend>
      <SettingSwitch
        v-model="form.quantityAvailable"
        :label="translate('admin.settings.quantityMode')"
        :hint="translate('admin.settings.quantityModeHint')"
      />
    </fieldset>
    <fieldset class="glass-soft p-2.5 sm:p-3">
      <legend class="px-1 font-bold">
        {{ translate('admin.settings.cardArtTitle') }}
      </legend>
      <div class="grid gap-2">
        <SettingSwitch
          v-model="form.cardBranding"
          :label="translate('admin.settings.cardBranding')"
          :hint="form.giftFieldModes.giftcard.link === 'off' ? translate('admin.settings.cardBrandingNeedsLink') : translate('admin.settings.cardBrandingHint')"
          :disabled="form.giftFieldModes.giftcard.link === 'off'"
        />
        <SettingSwitch
          v-model="form.cardCatalog"
          :label="translate('admin.settings.cardCatalog')"
          :hint="translate('admin.settings.cardCatalogHint')"
          :disabled="form.giftFieldModes.giftcard.link === 'off' || !form.cardBranding"
        />
      </div>
    </fieldset>
    <fieldset class="glass-soft p-2.5 sm:col-span-2 sm:p-3">
      <legend class="px-1 font-bold">
        {{ translate('admin.settings.amountsTitle') }}
      </legend>
      <div class="grid gap-2.5">
        <div>
          <label
            :for="fieldIds.maximum"
            class="label"
          >{{ translate('admin.settings.amountMaximum') }}<RequiredMark :is-required="true" /></label>
          <MoneyInput
            :id="fieldIds.maximum"
            v-model="form.amountMaximum"
            required
            :invalid="!!fieldErrors['amountLimits.maximum']"
          />
          <p class="hint">
            {{ translate('admin.settings.amountMaximumHint') }}
          </p>
          <FieldError :message="fieldErrors['amountLimits.maximum']" />
        </div>
        <div class="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label
              :for="fieldIds.money"
              class="label"
            >{{ translate('admin.settings.moneyDefaultMax') }}<RequiredMark :is-required="false" /></label>
            <MoneyInput
              :id="fieldIds.money"
              v-model="form.moneyDefaultMax"
              :describedby="fieldIds.hint"
              :invalid="!!fieldErrors['amountLimits.moneyDefaultMax']"
            />
            <FieldError :message="fieldErrors['amountLimits.moneyDefaultMax']" />
          </div>
          <div>
            <label
              :for="fieldIds.giftcard"
              class="label"
            >{{ translate('admin.settings.giftcardDefaultMax') }}<RequiredMark :is-required="false" /></label>
            <MoneyInput
              :id="fieldIds.giftcard"
              v-model="form.giftcardDefaultMax"
              :describedby="fieldIds.hint"
              :invalid="!!fieldErrors['amountLimits.giftcardDefaultMax']"
            />
            <FieldError :message="fieldErrors['amountLimits.giftcardDefaultMax']" />
          </div>
        </div>
        <p
          :id="fieldIds.hint"
          class="hint"
        >
          {{ translate('admin.settings.defaultMaxHint') }}
        </p>
      </div>
    </fieldset>
  </div>
</template>
