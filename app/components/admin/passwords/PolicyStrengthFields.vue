<script setup lang="ts">
import { PASSWORDS } from '#shared/config/passwords'
import { getCategoryRange, getCategoryRank, STRENGTH_CATEGORIES, STRENGTH_COLORS } from '#shared/password/categories'
import { ENGINE_IDS, ENGINE_LABELS } from '#shared/password/engine-ids'
import type { StrengthSettings } from '#shared/password/policy'
import { useI18n } from '~/composables/i18n'

/**
 * The strength bar: master switch, λ of the soft minimum, lowest accepted category and each heuristic (on/off +
 * weight). With the master off, or every heuristic off, members see no bar and no strength requirement.
 */
const props = defineProps<{ strength: StrengthSettings, envLambda: number }>()
const { translate } = useI18n()
const form = toRef(props, 'strength')
const categoryFieldId = useId()
const minimumRank = computed(() => getCategoryRank(props.strength.minCategory))
const isOff = computed(() => !form.value.enabled)
const hasActiveEngine = computed(() => ENGINE_IDS.some(engineId => form.value.engines[engineId].enabled))
const formatDecimal = (value: number): string => value.toFixed(2)
const formatLambda = (value: number): string => value.toFixed(3)
</script>

<template>
  <section class="grid gap-3">
    <h3 class="font-bold">
      {{ translate('admin.passwords.strengthTitle') }}
    </h3>
    <SettingSwitch
      v-model="form.enabled"
      :label="translate('admin.passwords.strengthEnabled')"
      :hint="translate('admin.passwords.strengthEnabledHint')"
    />
    <p
      v-if="form.enabled && !hasActiveEngine"
      class="text-sm font-semibold text-warn"
    >
      {{ translate('admin.passwords.noEngineActive') }}
    </p>
    <div
      class="grid gap-3"
      :class="{ 'opacity-55': isOff }"
    >
      <div>
        <label
          :for="categoryFieldId"
          class="label"
        >{{ translate('admin.passwords.minCategory') }}<RequiredMark :is-required="true" /></label>
        <select
          :id="categoryFieldId"
          v-model="form.minCategory"
          class="input"
          :disabled="isOff"
        >
          <option
            v-for="category in STRENGTH_CATEGORIES"
            :key="category"
            :value="category"
          >
            {{ translate(`password.category.${category}`) }} ({{ getCategoryRange(category).from }}–{{ getCategoryRange(category).to }})
          </option>
        </select>
        <div
          class="mt-2 flex h-2.5 overflow-hidden rounded-full"
          aria-hidden="true"
        >
          <span
            v-for="(category, rank) in STRENGTH_CATEGORIES"
            :key="category"
            class="h-full flex-1"
            :style="{ backgroundColor: STRENGTH_COLORS[category], opacity: rank >= minimumRank ? 1 : 0.25 }"
          />
        </div>
      </div>
      <RangeField
        v-model="form.lambda"
        :label="translate('admin.passwords.lambda')"
        :hint="translate('admin.passwords.lambdaHint', { value: envLambda })"
        :min="PASSWORDS.lambda.min"
        :max="PASSWORDS.lambda.max"
        :step="PASSWORDS.lambda.step"
        :format="formatLambda"
        :disabled="isOff"
      />
      <fieldset>
        <legend class="label">
          {{ translate('admin.passwords.engines') }}
        </legend>
        <div class="grid gap-2">
          <div
            v-for="engineId in ENGINE_IDS"
            :key="engineId"
            class="glass-soft grid gap-1.5 p-2.5"
          >
            <SettingSwitch
              v-model="form.engines[engineId].enabled"
              class="border-0 bg-transparent p-0"
              :label="ENGINE_LABELS[engineId]"
              :hint="translate(`admin.passwords.engineHint.${engineId}`)"
              :disabled="isOff"
            />
            <RangeField
              v-model="form.engines[engineId].weight"
              :label="translate('admin.passwords.weight')"
              :min="PASSWORDS.weight.min"
              :max="PASSWORDS.weight.max"
              :step="PASSWORDS.weight.step"
              :format="formatDecimal"
              :disabled="isOff || !form.engines[engineId].enabled"
            />
          </div>
        </div>
      </fieldset>
    </div>
  </section>
</template>
