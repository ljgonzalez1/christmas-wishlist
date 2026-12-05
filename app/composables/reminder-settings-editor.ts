import { DEFAULT_GIFT_REMINDERS, REMINDER_LIMITS, type GiftReminderSettings, type ReminderStage } from '#shared/domain/gift-reminders'
import { giftReminderSettingsSchema } from '#shared/validation/gift-reminders'
import { loadPageData } from '~/utils/page-data'
import { useSchemaForm } from './schema-form'
import { useI18n } from './i18n'
import { useAdminReminderService } from './services'
import { useToast } from './toast'

function copySettings(settings: GiftReminderSettings): GiftReminderSettings {
  return { enabled: settings.enabled, stages: settings.stages.map(stage => ({ ...stage, notices: [...stage.notices] })) }
}

function createStageId(): string {
  return `s${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`.slice(0, 24)
}

/** The admin's table of reminder stages: edited locally, saved as one table (sorted from the earliest stage). */
export async function useReminderSettingsEditor() {
  const adminReminderService = useAdminReminderService()
  const toast = useToast()
  const { translate } = useI18n()
  const { errors, isSaving, submitValidated } = useSchemaForm()
  const { data: saved } = await useAsyncData('admin-reminders', () => loadPageData(() => adminReminderService.fetchReminderSettings()))
  const draft = reactive<GiftReminderSettings>(copySettings(saved.value ?? DEFAULT_GIFT_REMINDERS))
  const canAddStage = computed(() => draft.stages.length < REMINDER_LIMITS.maxStages)

  function addStage(): void {
    const earliest = Math.min(...draft.stages.map(stage => stage.daysBefore), REMINDER_LIMITS.maxDaysBefore + 1)
    const stage: ReminderStage = { id: createStageId(), daysBefore: Math.max(0, earliest - 1), minimumOptions: 3, isMinimumShown: true, notices: ['modal_few'] }
    draft.stages = [...draft.stages, stage]
  }

  function removeStage(stageId: string): void {
    draft.stages = draft.stages.filter(stage => stage.id !== stageId)
  }

  function restoreDefaults(): void {
    Object.assign(draft, copySettings(DEFAULT_GIFT_REMINDERS))
  }

  async function saveReminderSettings(): Promise<void> {
    const sorted = { ...draft, stages: [...draft.stages].sort((first, second) => second.daysBefore - first.daysBefore) }
    await submitValidated(giftReminderSettingsSchema, sorted, async (request) => {
      Object.assign(draft, copySettings(await adminReminderService.replaceReminderSettings(request)))
      toast.showSuccess(translate('common.savedOk'))
    })
  }

  return { draft, errors, isSaving, canAddStage, addStage, removeStage, restoreDefaults, saveReminderSettings }
}
