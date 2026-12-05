import type { AdminMailOverview, AdminMailResult } from '#shared/contracts/member-mails'
import { adminMailSchema } from '#shared/validation/member-mails'
import { isApiError } from '~/services/api/api-error'
import { useConfirmDialog } from './confirm-dialog'
import { useI18n } from './i18n'
import { useAdminMemberMailService } from './services'
import { useToast } from './toast'

/**
 * The admin's e-mail to members (16.9.0): who it goes to (each person with their own count: used, left, when one
 * more may go), subject and text, confirmation, and what happened for each person.
 */
export async function useMemberMailComposer() {
  const service = useAdminMemberMailService()
  const toast = useToast()
  const { translate } = useI18n()
  const { requestConfirmation } = useConfirmDialog()
  const overview = ref<AdminMailOverview | null>(null)
  const selected = ref<string[]>([])
  const filter = ref('')
  const subject = ref('')
  const body = ref('')
  const errors = ref<Record<string, string>>({})
  const results = ref<AdminMailResult[]>([])
  const isSending = ref(false)

  async function reload(): Promise<void> {
    overview.value = await service.fetchOverview()
  }

  const visible = computed(() => {
    const text = filter.value.trim().toLowerCase()
    return (overview.value?.recipients ?? []).filter(person => !text || person.name.toLowerCase().includes(text) || person.username.includes(text))
  })

  function selectAll(isOn: boolean): void {
    selected.value = isOn ? visible.value.filter(person => person.hasEmail && person.status !== 'blocked').map(person => person.id) : []
  }

  async function send(): Promise<void> {
    const parsed = adminMailSchema.safeParse({ userIds: selected.value, subject: subject.value, body: body.value })
    errors.value = parsed.success ? {} : Object.fromEntries(parsed.error.issues.map(issue => [String(issue.path[0]), translate('validation.required')]))
    if (!parsed.success) return
    const isConfirmed = await requestConfirmation({
      title: translate('admin.memberMails.confirmTitle'), message: translate('admin.memberMails.confirmMsg', { count: parsed.data.userIds.length }),
      confirmLabel: translate('admin.memberMails.send'),
    })
    if (!isConfirmed) return
    isSending.value = true
    try {
      const sent = await service.sendMail(parsed.data)
      results.value = sent.results
      toast.showSuccess(sent.message)
      if (sent.results.some(result => result.outcome === 'sent')) {
        subject.value = ''
        body.value = ''
      }
      await reload()
    }
    catch (error) {
      toast.showError(isApiError(error) ? Object.values(error.fieldErrors)[0] ?? error.message : translate('common.unknownError'))
    }
    finally {
      isSending.value = false
    }
  }

  await reload().catch(() => undefined)
  return { overview, selected, filter, subject, body, errors, results, isSending, visible, selectAll, send, reload }
}
