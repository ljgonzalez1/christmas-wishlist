/**
 * Which account fields the admin makes mandatory (the gift fields are in gift-fields.ts). Only checked when an
 * account is created or a field edited: accounts saved under other settings stay valid.
 *
 * The given name, the private username and the password are always required and not listed here. The photo is never
 * required: an account without one gets the default picture (as a WebP avatar).
 */
export const ACCOUNT_FIELDS = ['familyNames', 'email', 'nickname', 'birthday', 'phone', 'address', 'sizes', 'likes', 'initialBudget'] as const
export type AccountField = typeof ACCOUNT_FIELDS[number]

export type RequiredFields<TField extends string> = Record<TField, boolean>

/**
 * Family names and the phone are required unless the admin says otherwise; the rest is optional. The initial budget
 * (16.6) is asked at sign-up, optional by default: making it required later never touches accounts without one (they
 * stay without it until the person writes one).
 */
export const DEFAULT_ACCOUNT_REQUIRED_FIELDS: RequiredFields<AccountField> = {
  familyNames: true, email: false, nickname: false, birthday: false, phone: true, address: false, sizes: false, likes: false, initialBudget: false,
}

/** Stored or received switches made valid: anything missing takes the default. */
export function normalizeRequiredFields<TField extends string>(raw: unknown, fields: readonly TField[], defaults: RequiredFields<TField>): RequiredFields<TField> {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<string, unknown>>
  return Object.fromEntries(fields.map(field => [field, typeof source[field] === 'boolean' ? source[field] : defaults[field]])) as RequiredFields<TField>
}

export function listMissingFields<TField extends string>(presence: Record<TField, boolean>, required: RequiredFields<TField>): TField[] {
  return (Object.keys(required) as TField[]).filter(field => required[field] && !presence[field])
}

/** The optional parts of a new account, as the sign-up and the admin's forms hold them. */
export interface AccountDraftFields {
  familyNames?: string | null
  email?: string | null
  nickname?: string | null
  birthdayDay?: number | null
  phone?: string | null
  address?: object | null
  shirtSize?: string | null
  pantsSize?: string | null
  shoeSize?: string | null
  likes?: string | null
  /** The initial budget (16.6) */
  budget?: number | null
}

/** Form field that carries each configurable account field (where its error is shown). */
export const ACCOUNT_FIELD_INPUTS: Record<AccountField, string> = {
  familyNames: 'familyNames', email: 'email', nickname: 'nickname', birthday: 'birthdayDay', phone: 'phone', address: 'address', sizes: 'shirtSize',
  likes: 'likes', initialBudget: 'budget',
}

/** Which configurable account fields a draft provides (sizes: any one of them). */
export function describeAccountPresence(draft: AccountDraftFields): Record<AccountField, boolean> {
  const isFilled = (text: string | null | undefined): boolean => !!text?.trim()
  return {
    familyNames: isFilled(draft.familyNames), email: isFilled(draft.email), nickname: isFilled(draft.nickname), birthday: draft.birthdayDay != null, phone: isFilled(draft.phone),
    address: draft.address != null, sizes: isFilled(draft.shirtSize) || isFilled(draft.pantsSize) || isFilled(draft.shoeSize),
    likes: isFilled(draft.likes), initialBudget: draft.budget !== null && draft.budget !== undefined,
  }
}
