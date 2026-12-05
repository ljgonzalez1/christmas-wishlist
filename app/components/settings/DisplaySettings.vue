<script setup lang="ts">
import { MOTION_MODES } from '#shared/domain/display-preferences'
import { useDisplayPreferencesEditor } from '~/composables/display-preferences-editor'
import { useI18n } from '~/composables/i18n'

/**
 * Display & accessibility: animations (auto / on / reduced / off), text size, high contrast, easy-reading font,
 * extra spacing and the frosted-glass effect.
 */
const { translate } = useI18n()
const { preferences, isSyncedToAccount, canSyncToAccount, applyDisplayPreferences, resetDisplayPreferences } = useDisplayPreferencesEditor()
const motionGroupName = useId()
const motionOptions = computed(() => MOTION_MODES.map(mode => ({
  value: mode, label: translate(`a11y.motion_${mode}`), hint: translate(`a11y.motionHint_${mode}`),
})))
</script>

<template>
  <section class="card grid gap-5">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 class="section-title">
          {{ translate('a11y.title') }}
        </h2>
        <p class="mt-1 text-muted">
          {{ translate('a11y.lead') }}
        </p>
      </div>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        @click="resetDisplayPreferences"
      >
        {{ translate('a11y.reset') }}
      </button>
    </div>

    <fieldset>
      <legend class="label">
        {{ translate('a11y.motion') }}
      </legend>
      <div class="grid gap-2">
        <div class="grid gap-2 sm:grid-cols-2">
          <label
            v-for="option in motionOptions"
            :key="option.value"
            class="glass-soft flex cursor-pointer items-start gap-3 p-3 transition hover:bg-surface"
            :class="preferences.motion === option.value ? 'ring-2 ring-gold-400' : ''"
          >
            <input
              type="radio"
              :name="motionGroupName"
              :value="option.value"
              :checked="preferences.motion === option.value"
              class="mt-1 size-5 accent-berry-600"
              @change="applyDisplayPreferences({ motion: option.value })"
            >
            <span class="min-w-0">
              <span class="block font-semibold">{{ option.label }}</span>
              <span class="block text-sm text-muted">{{ option.hint }}</span>
            </span>
          </label>
        </div>
      </div>
    </fieldset>

    <TextSizeControl
      :scale="preferences.textScale"
      @change="scale => applyDisplayPreferences({ textScale: scale })"
    />

    <div class="grid gap-3 sm:grid-cols-2">
      <SettingSwitch
        :model-value="preferences.contrast === 'high'"
        :label="translate('a11y.contrast')"
        :hint="translate('a11y.contrastHint')"
        @update:model-value="isOn => applyDisplayPreferences({ contrast: isOn ? 'high' : 'normal' })"
      />
      <SettingSwitch
        :model-value="preferences.readingFont"
        :label="translate('a11y.readingFont')"
        :hint="translate('a11y.readingFontHint')"
        @update:model-value="isOn => applyDisplayPreferences({ readingFont: isOn })"
      />
      <SettingSwitch
        :model-value="preferences.readingSpacing"
        :label="translate('a11y.readingSpacing')"
        :hint="translate('a11y.readingSpacingHint')"
        @update:model-value="isOn => applyDisplayPreferences({ readingSpacing: isOn })"
      />
      <SettingSwitch
        :model-value="preferences.glass"
        :label="translate('a11y.glass')"
        :hint="translate('a11y.glassHint')"
        @update:model-value="isOn => applyDisplayPreferences({ glass: isOn })"
      />
    </div>
    <label
      v-if="canSyncToAccount"
      class="flex items-start gap-2 text-sm font-semibold"
    >
      <input
        v-model="isSyncedToAccount"
        type="checkbox"
        class="mt-0.5 size-5 accent-berry-600"
      >
      <span>{{ translate('a11y.sync') }}</span>
    </label>
  </section>
</template>
