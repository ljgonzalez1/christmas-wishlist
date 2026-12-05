import type { PasswordPolicyInfo } from '#shared/contracts/password'
import type { EngineId } from '#shared/password/engine-ids'
import { combineEvaluation, listEnabledChecks } from '#shared/password/evaluation'
import type { CheckId, CheckResult, EngineResult, PasswordEvaluation } from '#shared/password/evaluation-types'
import { listActiveEngines, type PasswordPolicy } from '#shared/password/policy'
import type { PasswordRulesResult } from '#shared/password/rules'
import { askWorker, readJobFailure } from './worker-pool'

/** Blocking checks worth running: the enabled ones whose list exists on the server. */
function listActiveChecks(policy: PasswordPolicy, info: PasswordPolicyInfo | null): CheckId[] {
  return listEnabledChecks(policy.dictionaries).filter((checkId) => {
    if (checkId === 'dictionary') return info?.builtInDictionaryAvailable ?? false
    if (checkId === 'customDictionary') return (info?.customDictionaryWords ?? 0) > 0
    return true
  })
}

async function measureEngine(engineId: EngineId, password: string, userInputs: string[]): Promise<EngineResult> {
  const answer = await askWorker(engineId, password, userInputs)
  if (answer.engine) return answer.engine
  const failure = readJobFailure(engineId)
  return { id: engineId, status: failure ? 'error' : 'timeout', score: null, native: null, error: failure ?? undefined }
}

async function runCheck(checkId: CheckId, password: string, userInputs: string[]): Promise<CheckResult> {
  const answer = await askWorker(checkId, password, userInputs)
  return answer.check ?? { id: checkId, status: 'error', error: readJobFailure(checkId) ?? 'timeout' }
}

/** Every active engine and check in parallel, combined with the policy (the server evaluates again). */
export async function evaluateInWorkers(
  password: string, policy: PasswordPolicy, rules: PasswordRulesResult | null, info: PasswordPolicyInfo | null, userInputs: string[] = [],
): Promise<PasswordEvaluation> {
  const [engines, checks] = await Promise.all([
    Promise.all(listActiveEngines(policy).map(engineId => measureEngine(engineId, password, userInputs))),
    Promise.all(listActiveChecks(policy, info).map(checkId => runCheck(checkId, password, userInputs))),
  ])
  return combineEvaluation(rules, engines, checks, policy)
}
