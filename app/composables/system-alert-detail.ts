import type { SystemAlertDetail } from '#shared/contracts/admin'
import { readFailureMessage } from '~/utils/failure-message'
import { useI18n } from './i18n'
import { useAdminSiteService } from './services'
import { useToast } from './toast'

/**
 * One problem of the admin's log for its window: loaded when the window opens (a newer request wins), its facts
 * ready to show and its excerpt (summary, stored detail, every occurrence with its lines) ready to copy or save.
 */
export function useSystemAlertDetail(readFingerprint: () => string | null) {
  const { translate, formatShortDateTime } = useI18n()
  const toast = useToast()
  const siteService = useAdminSiteService()
  const detail = ref<SystemAlertDetail | null>(null)
  const failure = ref('')
  const isLoading = ref(false)
  let request = 0

  async function loadDetail(fingerprint: string): Promise<void> {
    const current = ++request
    isLoading.value = true
    failure.value = ''
    detail.value = null
    try {
      const loaded = await siteService.fetchSystemAlert(fingerprint)
      if (current === request) detail.value = loaded
    }
    catch (error) {
      if (current === request) failure.value = readFailureMessage(error, translate('common.unknownError'))
    }
    finally {
      if (current === request) isLoading.value = false
    }
  }

  watch(readFingerprint, (fingerprint) => {
    if (fingerprint) void loadDetail(fingerprint)
    else request++
  }, { immediate: true })

  const facts = computed(() => {
    const alert = detail.value?.alert
    if (!alert) return []
    return [
      { label: translate('admin.system.alertKind'), value: translate(`alerts.kinds.${alert.kind}.title`) },
      { label: translate('admin.system.alertCount'), value: String(alert.occurrences) },
      { label: translate('admin.system.alertFirstSeen'), value: formatShortDateTime(alert.firstSeenAt) },
      { label: translate('admin.system.alertLastSeen'), value: formatShortDateTime(alert.lastSeenAt) },
      {
        label: translate('admin.system.alertStatus'),
        value: alert.resolvedAt ? translate('admin.system.alertResolved', { date: formatShortDateTime(alert.resolvedAt) }) : translate('admin.system.alertOpenState'),
      },
    ]
  })

  const excerpt = computed(() => {
    const loaded = detail.value
    if (!loaded) return ''
    return `${[loaded.alert.summary, '', loaded.detail, '', ...loaded.log.entries.map(entry => entry.lines.join('\n'))].join('\n')}\n`
  })

  function isProblemLine(line: string): boolean {
    const fingerprint = readFingerprint()
    return Boolean(fingerprint && line.includes(fingerprint))
  }

  async function copyExcerpt(): Promise<void> {
    try {
      await navigator.clipboard.writeText(excerpt.value)
      toast.showSuccess(translate('admin.system.alertCopied'))
    }
    catch {
      // Clipboard not allowed here: the text stays selectable
    }
  }

  /** Saves the excerpt as a text file (made in the browser: nothing more is asked from the server). */
  function saveExcerpt(): void {
    const url = URL.createObjectURL(new Blob([excerpt.value], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `problema-${readFingerprint()?.slice(0, 12) ?? 'registro'}.log`
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }

  return { detail, failure, isLoading, facts, isProblemLine, copyExcerpt, saveExcerpt }
}
