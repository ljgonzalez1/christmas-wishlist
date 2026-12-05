import type { PasswordTestResult } from '#shared/contracts/password'
import { collectUserInputs } from '#shared/password/user-inputs'
import { passwordTestSchema } from '#shared/validation/password-policy'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateDeferredForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { evaluatePassword } from '#server/modules/passwords/password-evaluator'

/** The admin's tester: the same server evaluation as a sign-up, with the policy in force or a draft. Nothing is stored. */
export default defineApiHandler(async (event): Promise<PasswordTestResult> => {
  await enforceRateLimit(event, { name: 'password-test', limit: 60, windowMs: 60_000 })
  await requireAdmin(event)
  const body = await readValidatedJson(event, passwordTestSchema)
  const { rules: _rules, policy: _policy, ...evaluation } = await evaluatePassword(body.password, {
    email: null, userInputs: collectUserInputs(null, null, null, null), policy: body.policy,
  })
  return { evaluation: { ...evaluation, reasons: evaluation.reasons.map(reason => translateDeferredForRequest(event, reason)) } }
})
