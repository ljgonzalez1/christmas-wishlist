import { collectUserInputs } from '#shared/password/user-inputs'
import { isTechnicallyValidPassword } from '#shared/password/characters'
import { listRuleViolationMessages } from '#shared/password/rule-messages'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { combineFieldMessages, ValidationError } from '#server/core/errors/app-errors'
import { evaluatePassword } from './password-evaluator'

/** Whose password it is: personal words a guesser would try first. */
export interface PasswordOwner {
  username: string | null
  email: string | null
  name: string | null
  nickname: string | null
}

function buildContext(owner: PasswordOwner) {
  return { email: owner.email, userInputs: collectUserInputs(owner.username, owner.email, owner.name, owner.nickname) }
}

/**
 * Why a MEMBER's new password is not accepted (deferred messages; empty = accepted). An incomplete evaluation (an
 * engine or a check failed) is not accepted either: the person is asked to try again.
 */
export async function listPasswordProblems(password: string, owner: PasswordOwner): Promise<string[]> {
  const evaluation = await evaluatePassword(password, buildContext(owner))
  if (!evaluation.rules.passed) return listRuleViolationMessages(evaluation.rules)
  return evaluation.decision === 'accept' ? [] : evaluation.reasons
}

/** @throws ValidationError on the given field when the member's password breaks the policy. */
export async function assertPasswordAccepted(password: string, owner: PasswordOwner, field = 'password'): Promise<void> {
  const problems = await listPasswordProblems(password, owner)
  if (problems.length > 0) throw new ValidationError({ [field]: combineFieldMessages(problems) })
}

/**
 * The policy checks an ADMIN password breaks. Only the admin may keep such a password (any password of at least
 * one character): these are warnings, never a rejection.
 */
export async function listAdminPasswordWarnings(password: string, owner: PasswordOwner): Promise<string[]> {
  const evaluation = await evaluatePassword(password, buildContext(owner))
  const warnings = listRuleViolationMessages(evaluation.rules)
  return evaluation.decision === 'accept' ? warnings : [...warnings, ...evaluation.reasons]
}

/** @throws ValidationError when the admin's password breaks even the technical limits. */
export function assertAdminPasswordUsable(password: string, field = 'password'): void {
  if (!isTechnicallyValidPassword(password)) throw new ValidationError({ [field]: createDeferredMessage('password.adminTechnical') })
}
