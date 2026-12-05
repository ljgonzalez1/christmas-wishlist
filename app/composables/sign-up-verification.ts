import { TUNING } from '#shared/config/tuning'
import { VERIFICATION_CODE_LENGTH } from '#shared/constants/limits'
import type { RegistrationStarted } from '#shared/contracts/account'
import { registrationStartSchema, registrationVerifySchema } from '#shared/validation/auth'
import { isApiError } from '~/services/api/api-error'
import { getClientInstanceId } from '~/utils/client-instance'
import { readFailureMessage } from '~/utils/failure-message'
import { useCooldown } from './cooldown'
import { useI18n } from './i18n'
import { useRegistrationService } from './services'

export interface VerificationEvents {
  /** A code was e-mailed: show the code step */
  codeSent: () => void
  /** The address is proven (code, link, or codes switched off): the ticket is ready */
  verified: () => void
}

type SenderInfo = RegistrationStarted['sender']
const TOO_MANY_REQUESTS = TUNING.appComposablesSignUpVerification.TOO_MANY_REQUESTS

/**
 * Sign-up, proving the e-mail address: the person types it, confirms it in a dialog, and gets a 6-digit code valid for
 * 30 minutes (a new one every 2 minutes; a new code silently replaces the previous one). A complete code is checked
 * on its own once; after a mismatch only the button checks it again. A link from the e-mail works as well.
 */
export function useSignUpVerification(events: VerificationEvents) {
  const registrationService = useRegistrationService()
  const { translate, locale } = useI18n()
  const { secondsLeft, startCooldown } = useCooldown()
  const email = ref('')
  /** Honeypot: people never see it, bots fill it */
  const website = ref('')
  const code = ref('')
  const registrationToken = ref('')
  /** The address the ticket belongs to: coming back to it with the same address needs no new code */
  const verifiedEmail = ref('')
  const sender = ref<SenderInfo | null>(null)
  const ttlMinutes = ref(0)
  const isConfirmOpen = ref(false)
  const isBusy = ref(false)
  const errorMessage = ref('')
  /** Shown in a dialog: the code did not match (or expired) */
  const codeError = ref('')
  const hasFailedAttempt = ref(false)
  const isCodeComplete = computed(() => code.value.length === VERIFICATION_CODE_LENGTH)

  function rememberRetryAfter(error: unknown): void {
    const retryAfter = isApiError(error) && error.status === TOO_MANY_REQUESTS ? error.details.retryAfter : null
    if (typeof retryAfter === 'number') startCooldown(retryAfter)
  }

  /** Step "e-mail" → confirmation dialog, once the address looks right (straight on if it is already proven). */
  function askToConfirmEmail(): void {
    const parsed = registrationStartSchema.shape.email.safeParse(email.value)
    errorMessage.value = parsed.success ? '' : translate('validation.email')
    if (!parsed.success) return
    email.value = parsed.data
    if (registrationToken.value && verifiedEmail.value === parsed.data) return events.verified()
    isConfirmOpen.value = true
  }

  function keepTicket(token: string): void {
    registrationToken.value = token
    verifiedEmail.value = email.value
    events.verified()
  }

  async function requestCode(): Promise<void> {
    const parsed = registrationStartSchema.safeParse({ email: email.value, instanceId: getClientInstanceId(), website: website.value, locale: locale.value })
    if (!parsed.success) {
      errorMessage.value = translate('validation.email')
      return
    }
    isBusy.value = true
    errorMessage.value = ''
    try {
      const started = await registrationService.startRegistration(parsed.data)
      sender.value = started.sender
      ttlMinutes.value = started.ttlMinutes
      code.value = ''
      hasFailedAttempt.value = false
      if (started.ticket) return keepTicket(started.ticket.registrationToken)
      startCooldown(started.resendInSeconds)
      events.codeSent()
    }
    catch (error) {
      errorMessage.value = readFailureMessage(error, translate('common.unknownError'))
      rememberRetryAfter(error)
    }
    finally {
      isBusy.value = false
      isConfirmOpen.value = false
    }
  }

  async function checkCode(): Promise<void> {
    const parsed = registrationVerifySchema.safeParse({ email: email.value, code: code.value })
    if (!parsed.success || isBusy.value) return
    isBusy.value = true
    try {
      keepTicket((await registrationService.verifyRegistrationEmail(parsed.data)).registrationToken)
    }
    catch (error) {
      hasFailedAttempt.value = true
      codeError.value = readFailureMessage(error, translate('validation.code'))
    }
    finally {
      isBusy.value = false
    }
  }

  /** The last digit (or a pasted code) checks it right away, but only until a check fails. */
  watch(code, () => {
    if (isCodeComplete.value && !hasFailedAttempt.value) void checkCode()
  })

  async function verifyLinkToken(token: string): Promise<boolean> {
    try {
      const ticket = await registrationService.verifyRegistrationEmail({ token })
      email.value = ticket.email
      registrationToken.value = ticket.registrationToken
      verifiedEmail.value = ticket.email
      return true
    }
    catch (error) {
      errorMessage.value = readFailureMessage(error, translate('common.unknownError'))
      return false
    }
  }

  /** 16.9.0: who invited the person (the invitation's link proves the address) */
  const inviterName = ref('')

  /** The invitation link's token, sent in the body: the ticket comes back with the invited address. */
  async function openInvitation(token: string): Promise<boolean> {
    try {
      const ticket = await registrationService.openInvitation(token)
      email.value = ticket.email
      registrationToken.value = ticket.registrationToken
      verifiedEmail.value = ticket.email
      inviterName.value = ticket.inviterName
      return true
    }
    catch (error) {
      errorMessage.value = readFailureMessage(error, translate('common.unknownError'))
      return false
    }
  }

  function closeCodeError(): void {
    codeError.value = ''
  }

  return {
    email, website, code, registrationToken, sender, ttlMinutes, isConfirmOpen, isBusy, errorMessage, codeError, isCodeComplete,
    cooldownSeconds: secondsLeft, inviterName, askToConfirmEmail, requestCode, checkCode, verifyLinkToken, openInvitation, closeCodeError,
  }
}

export type SignUpVerification = ReturnType<typeof useSignUpVerification>
