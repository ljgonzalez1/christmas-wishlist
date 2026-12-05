import { TUNING } from '#shared/config/tuning'
import type { MailSettingsView, SmtpSecurity } from '#shared/contracts/admin'
import type { MailTransport } from '#shared/constants/mail'
import { mailSettingsSchema } from '#shared/validation/admin-site'
import { loadPageData } from '~/utils/page-data'
import { useSchemaForm } from './schema-form'
import { useAdminMailService } from './services'
import { useToast } from './toast'

export interface MailSettingsValues {
  transport: MailTransport
  host: string
  port: number
  security: SmtpSecurity
  user: string
  /** Empty = keep the stored secret */
  password: string
  apiKey: string
  fromName: string
  fromAddress: string
  webViewEnabled: boolean
  webViewBaseUrl: string
}

const DEFAULT_SMTP_PORT = TUNING.appComposablesMailSettingsForm.DEFAULT_SMTP_PORT

function readMailSettingsValues(view: MailSettingsView | null | undefined): MailSettingsValues {
  return {
    transport: view?.transport ?? 'smtp', host: view?.host ?? '', port: view?.port ?? DEFAULT_SMTP_PORT, security: view?.security ?? 'starttls',
    user: view?.user ?? '', password: '', apiKey: '', fromName: view?.fromName ?? '', fromAddress: view?.fromAddress ?? '',
    webViewEnabled: view?.webViewEnabled ?? true, webViewBaseUrl: view?.webViewBaseUrl ?? '',
  }
}

/** How e-mail leaves the site (SMTP, SMTP2GO API, log only or off), the sender and the "view in browser" link. */
export async function useMailSettingsForm() {
  const mailService = useAdminMailService()
  const toast = useToast()
  const { errors, isSaving, submitValidated } = useSchemaForm()
  const { data: mailSettings, refresh: refreshMailSettings } = await useAsyncData('admin-mail', () => loadPageData(() => mailService.fetchMailSettings()))
  const values = reactive<MailSettingsValues>(readMailSettingsValues(mailSettings.value))
  const connectionWarning = ref('')

  async function saveMailSettings(): Promise<void> {
    connectionWarning.value = ''
    await submitValidated(mailSettingsSchema, { ...values, port: Number(values.port) }, async (request) => {
      const saved = await mailService.saveMailSettings(request)
      toast.showSuccess(saved.message)
      connectionWarning.value = saved.warning ?? ''
      Object.assign(values, { password: '', apiKey: '' })
      await refreshMailSettings()
    })
  }

  return { mailSettings, values, errors, connectionWarning, isSaving, saveMailSettings }
}
