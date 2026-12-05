import type { Address } from '#shared/domain/address'
import type { OwnAccount } from '#shared/contracts/account'

/** The optional personal details (sign-up, settings): what helps the family choose a gift. */
export interface ProfileDetailsValues {
  phone: string | null
  address: Address | null
  addressShared: boolean
  birthdayDay: number | null
  birthdayMonth: number | null
  shirtSize: string
  pantsSize: string
  shoeSize: string
  likes: string
  dislikes: string
}

export function createEmptyProfileDetails(): ProfileDetailsValues {
  return {
    phone: null, address: null, addressShared: false, birthdayDay: null, birthdayMonth: null,
    shirtSize: '', pantsSize: '', shoeSize: '', likes: '', dislikes: '',
  }
}

export function readProfileDetails(account: OwnAccount): ProfileDetailsValues {
  return {
    phone: account.phone, address: account.address, addressShared: account.addressShared,
    birthdayDay: account.birthdayDay, birthdayMonth: account.birthdayMonth,
    shirtSize: account.shirtSize ?? '', pantsSize: account.pantsSize ?? '', shoeSize: account.shoeSize ?? '',
    likes: account.likes ?? '', dislikes: account.dislikes ?? '',
  }
}
