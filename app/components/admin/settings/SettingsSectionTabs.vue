<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useMotion } from '~/composables/motion'
import { SETTINGS_SECTIONS, SETTINGS_SECTION_ICONS, type SettingsSection } from '~/utils/settings-sections'

/**
 * The groups of the settings (16.10.1) as a row of tabs: wrapped on wide screens, one sideways-scrolling row on
 * phones. A gold dot marks a group with unsaved changes; a red count, one with errors to fix.
 */
const selected = defineModel<SettingsSection>({ required: true })
defineProps<{ unsaved: ReadonlySet<SettingsSection>, errorCounts: Partial<Record<SettingsSection, number>> }>()
const { translate } = useI18n()
const { isFullMotion } = useMotion()
const tabList = ref<HTMLElement | null>(null)

/** On phones the row scrolls sideways: the open group's tab is brought to the middle (the page itself never moves). */
function centerSelectedTab(): void {
  const row = tabList.value
  const tab = row?.querySelector<HTMLElement>('[aria-selected="true"]')
  if (!row || !tab || row.scrollWidth <= row.clientWidth) return
  row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: isFullMotion.value ? 'smooth' : 'auto' })
}

onMounted(centerSelectedTab)
watch(selected, () => nextTick(centerSelectedTab))
</script>

<template>
  <div
    ref="tabList"
    class="glass no-scrollbar relative -mx-1 flex gap-1 overflow-x-auto p-1 sm:mx-0 sm:flex-wrap sm:overflow-visible"
    role="tablist"
    :aria-label="translate('admin.settings.sectionsNav')"
  >
    <button
      v-for="section in SETTINGS_SECTIONS"
      :key="section"
      type="button"
      role="tab"
      class="btn btn-sm relative shrink-0 whitespace-nowrap hyphens-none"
      :class="selected === section ? 'bg-surface-strong shadow-sm ring-1 ring-gold-400/70 ring-inset' : ''"
      :aria-selected="selected === section"
      @click="selected = section"
    >
      <LottieIcon :name="SETTINGS_SECTION_ICONS[section]" />
      {{ translate(`admin.settings.sections.${section}.tab`) }}
      <span
        v-if="errorCounts[section]"
        class="grid size-5 place-items-center rounded-full bg-bad text-[0.65rem] font-extrabold text-white"
      >
        <span aria-hidden="true">{{ errorCounts[section] }}</span>
        <span class="sr-only">{{ translate('admin.settings.sectionErrors', { count: errorCounts[section] ?? 0 }) }}</span>
      </span>
      <span
        v-else-if="unsaved.has(section)"
        class="size-2 rounded-full bg-gold-500"
      >
        <span class="sr-only">{{ translate('admin.settings.sectionUnsaved') }}</span>
      </span>
    </button>
  </div>
</template>
