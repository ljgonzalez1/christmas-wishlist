import { combineEvaluation, listEnabledChecks } from '#shared/password/evaluation'
import type { PasswordEvaluation } from '#shared/password/evaluation-types'
import { listActiveEngines, type PasswordPolicy } from '#shared/password/policy'
import { checkPasswordRules, type PasswordRulesResult } from '#shared/password/rules'
import { measureWithEngine } from '#shared/password/engines/registry'
import { logger } from '#server/core/logging/logger'
import { runBlockingChecks } from './password-checks'
import { getPasswordPolicy } from './password-policy-service'

/** Who the password is for: the e-mail feeds a rule and personal words count as guessable. */
export interface PasswordContext {
  email: string | null
  userInputs: string[]
  /** A draft policy (the admin's tester); the policy in force otherwise */
  policy?: PasswordPolicy
}

export interface ServerPasswordEvaluation extends PasswordEvaluation {
  rules: PasswordRulesResult
  policy: PasswordPolicy
}

/**
 * The trusted decision when a password is CREATED: rules + every active engine + the enabled blocking lists, with
 * the policy stored on the server. Browsers only show a live estimate; a client score is never used. Signing in never
 * goes through here, so passwords chosen under older rules keep working.
 */
export async function evaluatePassword(password: string, context: PasswordContext): Promise<ServerPasswordEvaluation> {
  const policy = context.policy ?? await getPasswordPolicy()
  const rules = checkPasswordRules(password, { email: context.email, rules: policy.rules })
  const [engines, checks] = await Promise.all([
    Promise.all(listActiveEngines(policy).map(id => measureWithEngine(id, password, context.userInputs))),
    runBlockingChecks(password, listEnabledChecks(policy.dictionaries)),
  ])
  for (const engine of engines.filter(result => result.status !== 'ok')) {
    logger.warn('password engine failed', { engine: engine.id, error: engine.error ?? null })
  }
  return { ...combineEvaluation(rules, engines, checks, policy), rules, policy }
}
