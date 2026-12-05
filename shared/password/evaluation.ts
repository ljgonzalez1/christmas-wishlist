import { createDeferredMessage } from '../i18n/deferred-messages'
import { classifyStrength, getCategoryRank, type StrengthCategory } from './categories'
import type { CheckId, CheckResult, EngineResult, PasswordDecision, PasswordEvaluation } from './evaluation-types'
import { listActiveEngines, type DictionarySettings, type PasswordPolicy } from './policy'
import type { PasswordRulesResult } from './rules'
import { computeSoftMinimum } from './soft-minimum'

/** Which blocking lists the policy switches on (each needs the master switch too). */
export function listEnabledChecks(dictionaries: DictionarySettings): CheckId[] {
  if (!dictionaries.enabled) return []
  return [
    ...(dictionaries.pwned ? ['pwned' as const] : []),
    ...(dictionaries.topList ? ['dictionary' as const] : []),
    ...(dictionaries.custom ? ['customDictionary' as const] : []),
  ]
}

function selectActiveEngines(engines: EngineResult[], policy: PasswordPolicy): EngineResult[] {
  const active = new Set(listActiveEngines(policy))
  return engines.filter(engine => active.has(engine.id))
}

function selectActiveChecks(checks: CheckResult[], policy: PasswordPolicy): CheckResult[] {
  const enabled = new Set(listEnabledChecks(policy.dictionaries))
  return checks.filter(check => enabled.has(check.id) && check.status !== 'off')
}

function computeEngineScore(engines: EngineResult[], policy: PasswordPolicy): number | null {
  const scored = engines.filter(engine => engine.status === 'ok' && engine.score !== null)
  return computeSoftMinimum(scored.map(engine => ({ score: engine.score!, weight: policy.strength.engines[engine.id].weight })), policy.strength.lambda)
}

function isAnswered(check: CheckResult): boolean {
  return check.status === 'clean' || check.status === 'hit'
}

/** What people read after a list hit, most telling first: leaked n times, else among the most common, else common. */
const HIT_PRIORITY: CheckId[] = ['pwned', 'dictionary', 'customDictionary']

function findMostTellingHit(checks: CheckResult[]): CheckResult | null {
  return HIT_PRIORITY.map(id => checks.find(check => check.id === id && check.status === 'hit')).find(Boolean) ?? null
}

function describeHit(hit: CheckResult): string {
  if (hit.id === 'pwned') return createDeferredMessage('password.reason.pwned', { count: hit.breachCount ?? 1 })
  return createDeferredMessage(hit.id === 'dictionary' ? 'password.reason.mostCommon' : 'password.reason.common')
}

interface StrengthVerdict {
  passed: boolean | null
  reason: string | null
}

function judgeStrength(category: StrengthCategory | null, complete: boolean, hasActiveEngines: boolean, policy: PasswordPolicy): StrengthVerdict {
  if (!hasActiveEngines) return { passed: true, reason: null }
  if (!complete || category === null) return { passed: null, reason: createDeferredMessage('password.reason.incomplete') }
  if (getCategoryRank(category) >= getCategoryRank(policy.strength.minCategory)) return { passed: true, reason: null }
  return { passed: false, reason: createDeferredMessage('password.reason.belowMinimum', { min: `@password.category.${policy.strength.minCategory}` }) }
}

function decide(rulesPassed: boolean, strengthPassed: boolean | null): PasswordDecision {
  if (!rulesPassed || strengthPassed === false) return 'reject'
  return strengthPassed === null ? 'pending' : 'accept'
}

/**
 * Combines rules, engine scores and blocking checks with the policy. A blocking hit is "extremely weak" at once;
 * a technical failure of an active engine or check leaves the evaluation incomplete (decision "pending").
 */
export function combineEvaluation(rules: PasswordRulesResult | null, engines: EngineResult[], checks: CheckResult[], policy: PasswordPolicy): PasswordEvaluation {
  const activeEngines = selectActiveEngines(engines, policy)
  const activeChecks = selectActiveChecks(checks, policy)
  const hit = findMostTellingHit(activeChecks)
  const rulesPassed = rules ? rules.passed : true
  if (hit) {
    return { rulesPassed, engines, checks, score: 0, category: 'extremely_weak', complete: true, strengthPassed: false, decision: 'reject', reasons: [describeHit(hit)] }
  }
  const score = computeEngineScore(activeEngines, policy)
  const complete = activeEngines.every(engine => engine.status === 'ok' && engine.score !== null) && activeChecks.every(isAnswered)
  const category = score === null ? null : classifyStrength(score)
  const verdict = judgeStrength(category, complete, activeEngines.length > 0, policy)
  return {
    rulesPassed, engines, checks, score, category, complete,
    strengthPassed: verdict.passed,
    decision: decide(rulesPassed, verdict.passed),
    reasons: verdict.reason ? [verdict.reason] : [],
  }
}
