import type { ProfileUpdate } from '#shared/validation/profile'
import type { Account, ProfileChanges, SettingsChanges } from '../accounts/account-types'

/** Profile fields as the edit forms send them: undefined = unchanged, null = cleared. */
export type ProfileEdit = Partial<ProfileUpdate>

function choose<TValue>(edit: ProfileEdit, field: keyof ProfileEdit, changed: TValue | undefined, current: TValue, isAllowed = true): TValue {
  return isAllowed && field in edit && changed !== undefined ? changed : current
}

/** The admin is not a member: it only has names, a nickname, a phone and a language. Given names can never be cleared. */
export function mergeProfileChanges(account: Account, edit: ProfileEdit): ProfileChanges {
  const isMember = account.role === 'user'
  return {
    givenNames: edit.givenNames ?? account.givenNames,
    familyNames: choose(edit, 'familyNames', edit.familyNames, account.familyNames),
    nickname: choose(edit, 'nickname', edit.nickname, account.nickname),
    phone: choose(edit, 'phone', edit.phone, account.phone),
    address: choose(edit, 'address', edit.address, account.address, isMember),
    addressShared: choose(edit, 'addressShared', edit.addressShared, account.addressShared, isMember),
    birthdayDay: choose(edit, 'birthdayDay', edit.birthdayDay, account.birthdayDay, isMember),
    birthdayMonth: choose(edit, 'birthdayMonth', edit.birthdayMonth, account.birthdayMonth, isMember),
    shirtSize: choose(edit, 'shirtSize', edit.shirtSize, account.shirtSize, isMember),
    pantsSize: choose(edit, 'pantsSize', edit.pantsSize, account.pantsSize, isMember),
    shoeSize: choose(edit, 'shoeSize', edit.shoeSize, account.shoeSize, isMember),
    likes: choose(edit, 'likes', edit.likes, account.likes, isMember),
    dislikes: choose(edit, 'dislikes', edit.dislikes, account.dislikes, isMember),
  }
}

export function mergeSettingsChanges(account: Account, edit: ProfileEdit): SettingsChanges {
  return {
    locale: choose(edit, 'locale', edit.locale, account.locale),
    maxGiftOptions: choose(edit, 'maxGiftOptions', edit.maxGiftOptions, account.maxGiftOptions, account.role === 'user'),
  }
}
