import type { Ref } from 'vue'
import { registrationCompleteSchema } from '#shared/validation/auth'
import { collectFieldErrors } from '#shared/validation/field-errors'
import { isApiError } from '~/services/api/api-error'
import type { ImageUpload } from '~/services/api/multipart-body'
import { findMissingAccountFields } from '~/utils/account-requirements'
import { findStepOfField, PROFILE_STEPS, type ProfileStep } from '~/utils/sign-up-steps'
import { useI18n } from './i18n'
import { useNewPasswordFields } from './new-password-fields'
import { createEmptyProfileDetails, type ProfileDetailsValues } from './profile-details'
import { useRegistrationService } from './services'
import { useSiteSettings } from './site-settings'
import { useUsernameAvailability } from './username-availability'

export interface SignUpIdentity {
  givenNames: string
  familyNames: string
  nickname: string
  username: string
  /** The initial budget of the finances (16.6; optional unless the admin requires it) */
  budget: number | null
}

/** The outcome of the single final request: the server's message, or the step to fix (with the reason shown there). */
export type SignUpSubmission = { isSent: true, message: string } | { isSent: false, step: ProfileStep | null, message: string }

const BLOCKING_USERNAME_STATES = { taken: 'errors.usernameTaken', reserved: 'validation.usernameReserved', checking: 'auth.usernameChecking' } as const

function isFilled(value: unknown): boolean {
  return value !== null && value !== undefined && (typeof value !== 'string' || value.trim() !== '')
}

/**
 * Everything the sign-up steps collect, kept only in this tab (going back keeps it) until one final request. Each
 * step is valid on its own; its problems show on filled fields at once, and on empty ones after trying to continue.
 */
export function useSignUpDraft(email: Ref<string>, registrationToken: Ref<string>) {
  const registrationService = useRegistrationService()
  const { translate, translateMessage, locale } = useI18n()
  const settings = useSiteSettings()
  const identity = reactive<SignUpIdentity>({ givenNames: '', familyNames: '', nickname: '', username: '', budget: null })
  const details = reactive<ProfileDetailsValues>(createEmptyProfileDetails())
  const newPassword = useNewPasswordFields(() => email.value)
  const avatar = ref<ImageUpload | null>(null)
  const usernameCheck = useUsernameAvailability(toRef(identity, 'username'), registrationToken)
  const revealedSteps = ref<ProfileStep[]>([])
  const serverErrors = ref<Record<string, string>>({})

  function buildRequest(): Record<string, unknown> {
    return {
      registrationToken: registrationToken.value, ...identity, ...details, locale: locale.value,
      password: newPassword.password.value, passwordConfirm: newPassword.passwordConfirm.value,
    }
  }

  function findExtraProblems(): Record<string, string> {
    const required = translate('validation.required')
    const problems: Record<string, string> = {
      ...findMissingAccountFields({ ...details, ...identity }, settings.value.accountRequiredFields, ['email'], required),
      ...newPassword.findPasswordProblems(),
    }
    const usernameState = usernameCheck.state.value
    if (usernameState === 'taken' || usernameState === 'reserved' || usernameState === 'checking') problems.username = translate(BLOCKING_USERNAME_STATES[usernameState])
    return problems
  }

  const problems = computed<Record<string, string>>(() => {
    const parsed = registrationCompleteSchema.safeParse(buildRequest())
    const schemaProblems = parsed.success ? {} : collectFieldErrors(parsed.error)
    const translated = Object.fromEntries(Object.entries(schemaProblems).map(([field, message]) => [field, translateMessage(message)]))
    return { ...translated, ...findExtraProblems(), ...serverErrors.value }
  })

  function readDraftValue(field: string): unknown {
    const key = field.split('.')[0] ?? field
    if (key === 'password') return newPassword.password.value
    if (key === 'passwordConfirm') return newPassword.passwordConfirm.value
    if (key === 'avatar') return avatar.value
    if (key in identity) return identity[key as keyof SignUpIdentity]
    return details[key as keyof ProfileDetailsValues]
  }

  function listStepProblems(step: ProfileStep): Record<string, string> {
    return Object.fromEntries(Object.entries(problems.value).filter(([field]) => findStepOfField(field) === step))
  }

  function isStepValid(step: ProfileStep): boolean {
    return Object.keys(listStepProblems(step)).length === 0
  }

  /** What the step shows: problems of filled fields, or all of them once the person tried to continue. */
  function listVisibleErrors(step: ProfileStep): Record<string, string> {
    const stepProblems = Object.entries(listStepProblems(step))
    const isRevealed = revealedSteps.value.includes(step)
    return Object.fromEntries(stepProblems.filter(([field]) => isRevealed || isFilled(readDraftValue(field))))
  }

  function revealStepErrors(step: ProfileStep): void {
    if (!revealedSteps.value.includes(step)) revealedSteps.value = [...revealedSteps.value, step]
  }

  /** Any edit clears what the server said about that field. */
  watch([identity, details, avatar, newPassword.password], () => {
    serverErrors.value = {}
  })

  function findFirstStepWithProblems(fields: string[]): ProfileStep | null {
    const steps = fields.map(findStepOfField).filter((step): step is ProfileStep => step !== null)
    return PROFILE_STEPS.find(step => steps.includes(step)) ?? null
  }

  async function submitRegistration(): Promise<SignUpSubmission> {
    const pending = findFirstStepWithProblems(Object.keys(problems.value))
    if (pending) {
      revealStepErrors(pending)
      return { isSent: false, step: pending, message: translate('giftForm.checkFields') }
    }
    try {
      const request = registrationCompleteSchema.parse(buildRequest())
      return { isSent: true, message: (await registrationService.completeRegistration(request, avatar.value)).message }
    }
    catch (error) {
      serverErrors.value = isApiError(error) ? { ...error.fieldErrors } : {}
      const step = findFirstStepWithProblems(Object.keys(serverErrors.value))
      if (step) revealStepErrors(step)
      return { isSent: false, step, message: isApiError(error) ? error.message : translate('common.unknownError') }
    }
  }

  return {
    identity, details, newPassword, avatar, usernameState: usernameCheck.state,
    isStepValid, listVisibleErrors, revealStepErrors, submitRegistration,
  }
}

export type SignUpDraft = ReturnType<typeof useSignUpDraft>
