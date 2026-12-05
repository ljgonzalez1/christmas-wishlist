import { TUNING } from '#shared/config/tuning'
import type { Ref } from 'vue'
import type { FamilyMember } from '#shared/contracts/account'
import type { Gift } from '#shared/contracts/gift'
import { MAX_SPLIT_PARTICIPANTS } from '#shared/constants/limits'
import { computeMaxSplitDays, computeSplitExpiry, SPLIT_DEFAULT_DAYS } from '#shared/domain/split-expiry'
import { splitInvitationSchema, type SplitInvitationRequest } from '#shared/validation/split'
import { useNow } from './clock'
import { useFormErrors } from './form-errors'
import { useI18n } from './i18n'
import { useMemberService, useSplitService } from './services'
import { useSessionState } from './session-state'
import { useSiteSettings } from './site-settings'
import { useToast } from './toast'

const DEFAULT_SUGGESTION_BASIS_POINTS = TUNING.appComposablesSplitInvitationForm.DEFAULT_SUGGESTION_BASIS_POINTS

/**
 * The reserver's invitation form: who (registered people picked by photo and name; their e-mail addresses stay on
 * the server), an optional suggested share, when the invitation expires (1–12 days, never after 26 December) and a
 * message.
 */
export function useSplitInvitationForm(gift: Ref<Gift>, onSent: (updated: Gift) => void) {
  const splitService = useSplitService()
  const memberService = useMemberService()
  const session = useSessionState()
  const settings = useSiteSettings()
  const now = useNow()
  const toast = useToast()
  const { translate, formatDateTime } = useI18n()
  const errors = useFormErrors()
  const selectedPublicIds = ref<string[]>([])
  const family = ref<FamilyMember[]>([])
  const isSuggesting = ref(false)
  const suggestedBasisPoints = ref(DEFAULT_SUGGESTION_BASIS_POINTS)
  const expiresInDays = ref(SPLIT_DEFAULT_DAYS)
  const message = ref('')
  const isSending = ref(false)

  const isFull = computed(() => selectedPublicIds.value.length >= MAX_SPLIT_PARTICIPANTS)
  const maxDays = computed(() => computeMaxSplitDays(now.value || Date.now(), settings.value.timeZone))
  const expiryPreview = computed(() => formatDateTime(computeSplitExpiry(now.value || Date.now(), expiresInDays.value, settings.value.timeZone)))
  /** Everyone who may be invited: not me and not the gift's owner (it would spoil the surprise) */
  const pickableMembers = computed(() => family.value.filter(member => member.id !== session.value.user?.id && member.id !== gift.value.ownerId))

  watch(maxDays, (limit) => {
    expiresInDays.value = Math.min(expiresInDays.value, limit)
  }, { immediate: true })

  async function loadFamily(): Promise<void> {
    try {
      family.value = (await memberService.listFamily()).items
    }
    catch (error) {
      errors.showFailure(error)
    }
  }

  /** Picks or unpicks a person (at most the participant limit). */
  function toggleInvitee(publicId: string): void {
    const index = selectedPublicIds.value.indexOf(publicId)
    if (index >= 0) selectedPublicIds.value.splice(index, 1)
    else if (!isFull.value) selectedPublicIds.value.push(publicId)
  }

  /** The checked request, or null after showing what is wrong. */
  function validateInvitation(): SplitInvitationRequest | null {
    errors.clearErrors()
    const parsed = splitInvitationSchema.safeParse({
      invitees: [...selectedPublicIds.value],
      suggestedBasisPoints: isSuggesting.value ? suggestedBasisPoints.value : null,
      expiresInDays: expiresInDays.value,
      message: message.value,
    })
    if (parsed.success) return parsed.data
    errors.showValidationErrors(parsed.error)
    const { fieldErrors } = errors
    if (fieldErrors.value.invitees) errors.showFieldError('invitee', fieldErrors.value.invitees)
    return null
  }

  async function sendInvitations(): Promise<void> {
    const request = validateInvitation()
    if (!request) return
    isSending.value = true
    try {
      const updated = await splitService.inviteToSplit(gift.value.id, request)
      selectedPublicIds.value = []
      message.value = ''
      toast.showSuccess(translate('split.sent'))
      onSent(updated)
    }
    catch (error) {
      errors.showFailure(error)
      if (!Object.keys(errors.fieldErrors.value).length) toast.showError(errors.formError.value)
    }
    finally {
      isSending.value = false
    }
  }

  return {
    selectedPublicIds, isFull, pickableMembers, isSuggesting, suggestedBasisPoints, expiresInDays, maxDays, expiryPreview, message,
    isSending, errors, loadFamily, toggleInvitee, sendInvitations,
  }
}
