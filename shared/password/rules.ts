import { createCharacterClassifier, findForbiddenCharacters } from './characters'
import { DEFAULT_PASSWORD_RULES, type PasswordRules } from './rule-config'
import { listPasswordRequirements, type PasswordCheckId, type PasswordSubject, type RequirementMessage } from './requirements'

export interface PasswordRuleCheck {
  id: PasswordCheckId
  passed: boolean
  /** Listed only when it fails */
  isHiddenUntilFailed: boolean
  message: RequirementMessage
}

export interface PasswordRulesResult {
  /** Every requirement and technical limit is met */
  passed: boolean
  failed: PasswordCheckId[]
  /** The simplified checklist, in display order */
  checks: PasswordRuleCheck[]
  /** Characters outside the accepted set that were actually typed (max. 5); empty when any character is allowed */
  forbiddenCharacters: string[]
  length: number
}

export interface PasswordRulesContext {
  email?: string | null
  rules?: PasswordRules | null
}

/**
 * Checks a password against the members' rules (the server and the browser use this same function). Only used when a
 * password is created or changed: signing in never checks the rules, so passwords chosen under older rules still work.
 */
export function checkPasswordRules(password: unknown, context: PasswordRulesContext = {}): PasswordRulesResult {
  const text = typeof password === 'string' ? password : ''
  const rules = context.rules ?? DEFAULT_PASSWORD_RULES
  const subject: PasswordSubject = { text, characters: Array.from(text), email: context.email ?? null, classify: createCharacterClassifier(rules.allowedSymbols) }
  const checks: PasswordRuleCheck[] = listPasswordRequirements(rules).map(requirement => ({
    id: requirement.id,
    passed: requirement.isMet(subject),
    isHiddenUntilFailed: requirement.isHiddenUntilFailed,
    message: { key: requirement.message.key, params: { ...requirement.message.params, length: subject.characters.length } },
  }))
  const failed = checks.filter(check => !check.passed).map(check => check.id)
  return {
    passed: failed.length === 0,
    failed,
    checks,
    forbiddenCharacters: rules.onlyAcceptedCharacters ? findForbiddenCharacters(subject.characters, subject.classify) : [],
    length: subject.characters.length,
  }
}
