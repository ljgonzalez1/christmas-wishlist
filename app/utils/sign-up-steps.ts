/**
 * The sign-up flow, one screen per step. The e-mail confirmation is a dialog over the e-mail step; "verifying" is
 * the short wait while a link from the e-mail is checked. Nothing is sent until the install step.
 */
export const SIGN_UP_STEPS = ['email', 'code', 'names', 'account', 'photo', 'phone', 'birthday', 'likes', 'budget', 'address', 'install', 'waiting'] as const
export type SignUpStep = typeof SIGN_UP_STEPS[number]

/** Steps that collect the account's data (each one is checked before moving on). */
export const PROFILE_STEPS = ['names', 'account', 'photo', 'phone', 'birthday', 'likes', 'budget', 'address'] as const
export type ProfileStep = typeof PROFILE_STEPS[number]

const STEP_BY_FIELD: Readonly<Record<string, ProfileStep>> = {
  givenNames: 'names', familyNames: 'names', nickname: 'names',
  username: 'account', password: 'account', passwordConfirm: 'account',
  avatar: 'photo', phone: 'phone', birthdayDay: 'birthday', birthdayMonth: 'birthday',
  likes: 'likes', dislikes: 'likes', shirtSize: 'likes', pantsSize: 'likes', shoeSize: 'likes', sizes: 'likes',
  budget: 'budget', address: 'address', addressShared: 'address',
}

/** The step showing a field ("address.city" belongs to the address step). */
export function findStepOfField(field: string): ProfileStep | null {
  return STEP_BY_FIELD[field.split('.')[0] ?? ''] ?? null
}

/** The code step only exists when the admin requires e-mail codes. */
export function listSignUpSteps(requiresCode: boolean): SignUpStep[] {
  return SIGN_UP_STEPS.filter(step => requiresCode || step !== 'code')
}

/** The final request, sent in the background while the install step is shown. */
export type SubmissionState = 'sending' | 'sent' | 'failed'
