import type { OwnAccount } from '#shared/contracts/account'
import { profileUpdateSchema } from '#shared/validation/profile'
import { useSchemaForm } from './schema-form'
import { useI18n } from './i18n'
import { readProfileDetails } from './profile-details'
import { useProfileService } from './services'
import { useSessionState } from './session-state'
import { useToast } from './toast'

export interface OwnProfileValues {
  givenNames: string
  familyNames: string
  nickname: string
  maxGiftOptions: number | null
}

/** The member's own profile; the session is updated at once with the saved account. */
export function useOwnProfileForm(account: OwnAccount) {
  const profileService = useProfileService()
  const session = useSessionState()
  const toast = useToast()
  const { translate } = useI18n()
  const { errors, isSaving, submitValidated } = useSchemaForm()
  const identity = reactive<OwnProfileValues>({
    givenNames: account.givenNames, familyNames: account.familyNames, nickname: account.nickname ?? '',
    maxGiftOptions: account.maxGiftOptions,
  })
  const details = reactive(readProfileDetails(account))

  function storeAccount(updated: OwnAccount): void {
    session.value = { ...session.value, user: updated }
  }

  const saveOwnProfile = (): Promise<void> => submitValidated(profileUpdateSchema, { ...identity, ...details }, async (request) => {
    storeAccount(await profileService.updateProfile(request))
    toast.showSuccess(translate('settings.profileSaved'))
  })

  return { identity, details, errors, isSaving, saveOwnProfile }
}
