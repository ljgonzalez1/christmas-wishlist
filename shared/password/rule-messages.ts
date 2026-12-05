import { createDeferredMessage } from '../i18n/deferred-messages'
import type { PasswordRuleCheck, PasswordRulesResult } from './rules'

export function createForbiddenCharacterMessage(character: string): string {
  return createDeferredMessage('password.forbiddenChar', { char: character })
}

/** A check as a deferred message; a failed "accepted characters" check names each offending character instead. */
function describeFailedCheck(check: PasswordRuleCheck, result: PasswordRulesResult): string[] {
  if (check.id === 'charset' && result.forbiddenCharacters.length > 0) return result.forbiddenCharacters.map(createForbiddenCharacterMessage)
  return [createDeferredMessage(check.message.key, check.message.params)]
}

/** Deferred messages of the failed requirements, in checklist order. */
export function listRuleViolationMessages(result: PasswordRulesResult): string[] {
  return result.checks.filter(check => !check.passed).flatMap(check => describeFailedCheck(check, result))
}
