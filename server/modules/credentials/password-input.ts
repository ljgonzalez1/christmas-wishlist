import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { ValidationError } from '#server/core/errors/app-errors'
import type { Account } from '../accounts/account-types'
import type { PasswordOwner } from '../passwords/password-validator'

export function assertPasswordsMatch(password: string, confirmation: string): void {
  if (password !== confirmation) throw new ValidationError({ passwordConfirm: createDeferredMessage('password.issueMismatch') })
}

export function describePasswordOwner(account: Account): PasswordOwner {
  return { username: account.username, email: account.email, name: account.name, nickname: account.nickname }
}
