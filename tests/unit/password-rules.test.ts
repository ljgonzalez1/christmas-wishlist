import { describe, expect, it } from 'vitest'
import { resolveDeferredMessage } from '../../shared/i18n/deferred-messages'
import { translate } from '../../shared/i18n/translate'
import { combineEvaluation } from '../../shared/password/evaluation'
import { generatePassword } from '../../shared/password/generator'
import { createDefaultPasswordPolicy, isStrengthBarShown } from '../../shared/password/policy'
import { listPasswordRequirements } from '../../shared/password/requirements'
import { listRuleViolationMessages } from '../../shared/password/rule-messages'
import { DEFAULT_ALLOWED_SYMBOLS, SYMBOL_CATALOG } from '../../shared/password/characters'
import { DEFAULT_PASSWORD_RULES, findRuleContradictions, normalizePasswordRules, type CharacterClassRule, type PasswordRules } from '../../shared/password/rule-config'
import { checkPasswordRules } from '../../shared/password/rules'

const OFF: CharacterClassRule = { required: false, minimum: 1, requireDistinct: false, requireSeparated: false, showUpfront: true }

/** Only the uppercase class configured, nothing else visible (the shape of the examples in the specification). */
function buildUppercaseOnlyRules(upper: Partial<CharacterClassRule>): PasswordRules {
  return {
    ...structuredClone(DEFAULT_PASSWORD_RULES),
    length: { minimum: 1, maximum: 64, showUpfront: false },
    classes: { upper: { ...OFF, required: true, ...upper }, lower: OFF, digit: OFF, symbol: OFF },
    noSymbolAtEdges: { enabled: false, showUpfront: true },
    noUppercaseFirst: { enabled: false, showUpfront: true },
  }
}

function listVisibleTexts(rules: PasswordRules): string[] {
  return listPasswordRequirements(rules)
    .filter(requirement => !requirement.isHiddenUntilFailed)
    .map(requirement => translate('es_CL', requirement.message.key, requirement.message.params))
}

describe('simplified requirements shown to members', () => {
  it('5 uppercase with 2 different → one line', () => {
    expect(listVisibleTexts(buildUppercaseOnlyRules({ minimum: 5, requireDistinct: true }))).toEqual(['Al menos 5 mayúsculas, con 2 distintas o más'])
  })

  it('a class that is not required shows nothing', () => {
    expect(listVisibleTexts(buildUppercaseOnlyRules({ required: false, minimum: 3 }))).toEqual([])
  })

  it('with a minimum of 1, "different" and "not together" do not apply', () => {
    expect(listVisibleTexts(buildUppercaseOnlyRules({ minimum: 1, requireDistinct: true, requireSeparated: true }))).toEqual(['Al menos 1 mayúscula'])
  })

  it('3, different and not all together → still one line', () => {
    expect(listVisibleTexts(buildUppercaseOnlyRules({ minimum: 3, requireDistinct: true, requireSeparated: true })))
      .toEqual(['Al menos 3 mayúsculas, con 2 distintas o más y no todas juntas'])
  })

  it('exactly 2, different and apart → the short sentence', () => {
    expect(listVisibleTexts(buildUppercaseOnlyRules({ minimum: 2, requireDistinct: true, requireSeparated: true }))).toEqual(['Al menos 2 mayúsculas distintas y separadas'])
  })

  it('a rule not told upfront appears only when broken', () => {
    const rules = buildUppercaseOnlyRules({ minimum: 2, showUpfront: false })
    expect(listVisibleTexts(rules)).toEqual([])
    const result = checkPasswordRules('abc', { rules })
    expect(result.checks.find(check => check.id === 'upper_count')?.passed).toBe(false)
    expect(checkPasswordRules('AbC', { rules }).passed).toBe(true)
  })

  it('the default length reads as a range and both edge rules as one line', () => {
    const texts = listVisibleTexts(DEFAULT_PASSWORD_RULES)
    expect(texts).toContain('No empieza con mayúscula ni con símbolo, ni termina con símbolo')
    expect(texts.some(text => text.includes('caracteres'))).toBe(true)
  })

  it('never lists the accepted symbols; a refused one is named', () => {
    const rules = { ...structuredClone(DEFAULT_PASSWORD_RULES), allowedSymbols: '!@' }
    const result = checkPasswordRules('abcABC12!#xyz', { rules })
    expect(result.forbiddenCharacters).toEqual(['#'])
    const messages = listRuleViolationMessages(result).map(message => resolveDeferredMessage('es_CL', message))
    expect(messages.join(' ')).toContain('«#»')
    expect(messages.join(' ')).not.toContain('!@')
  })
})

describe('rule checks', () => {
  it('"not all together" needs at least two separate groups', () => {
    const rules = buildUppercaseOnlyRules({ minimum: 2, requireSeparated: true })
    expect(checkPasswordRules('xABx', { rules }).passed).toBe(false)
    expect(checkPasswordRules('xAxBx', { rules }).passed).toBe(true)
  })

  it('space and & are allowed by default', () => {
    expect(DEFAULT_ALLOWED_SYMBOLS).toContain(' ')
    expect(DEFAULT_ALLOWED_SYMBOLS).toContain('&')
    expect(SYMBOL_CATALOG.length).toBeGreaterThan(DEFAULT_ALLOWED_SYMBOLS.length)
  })

  it('the maximum length is enforced', () => {
    const rules = { ...structuredClone(DEFAULT_PASSWORD_RULES), length: { minimum: 4, maximum: 6, showUpfront: true } }
    expect(checkPasswordRules('aaaaaaa', { rules }).failed).toContain('length')
  })

  it('normalizing keeps valid values and repairs invalid ones', () => {
    const rules = normalizePasswordRules({ length: { minimum: 20, maximum: 10 }, allowedSymbols: '!!@x' }, DEFAULT_PASSWORD_RULES)
    expect(rules.length.maximum).toBeGreaterThanOrEqual(rules.length.minimum)
    expect(rules.allowedSymbols).toBe('!@')
  })

  it('contradictions are detected', () => {
    const rules = { ...structuredClone(DEFAULT_PASSWORD_RULES), length: { minimum: 4, maximum: 6, showUpfront: true } }
    expect(findRuleContradictions(rules)).toContain('classesExceedMaximum')
    expect(findRuleContradictions({ ...structuredClone(DEFAULT_PASSWORD_RULES), allowedSymbols: '' })).toContain('notEnoughSymbolsAllowed')
    expect(findRuleContradictions(DEFAULT_PASSWORD_RULES)).toEqual([])
  })
})

describe('generator', () => {
  it('meets the default rules and stays within the maximum', () => {
    for (let round = 0; round < 25; round++) {
      const password = generatePassword()
      expect(checkPasswordRules(password, { rules: DEFAULT_PASSWORD_RULES }).passed).toBe(true)
      expect(Array.from(password).length).toBeLessThanOrEqual(DEFAULT_PASSWORD_RULES.length.maximum)
    }
  })

  it('uses only allowed symbols', () => {
    const rules = { ...structuredClone(DEFAULT_PASSWORD_RULES), allowedSymbols: '%^' }
    const password = generatePassword(rules)
    expect(checkPasswordRules(password, { rules }).passed).toBe(true)
  })
})

describe('strength and dictionaries', () => {
  it('no active heuristic → no bar', () => {
    const policy = createDefaultPasswordPolicy()
    expect(isStrengthBarShown(policy)).toBe(true)
    policy.strength.enabled = false
    expect(isStrengthBarShown(policy)).toBe(false)
  })

  it('a leak wins over "most common" and "common"', () => {
    const policy = createDefaultPasswordPolicy()
    policy.dictionaries = { enabled: true, pwned: true, topList: true, custom: true }
    const evaluation = combineEvaluation(null, [], [
      { id: 'customDictionary', status: 'hit' }, { id: 'dictionary', status: 'hit' }, { id: 'pwned', status: 'hit', breachCount: 42 },
    ], policy)
    expect(resolveDeferredMessage('es_CL', evaluation.reasons[0]!)).toContain('42 veces')
  })

  it('a disabled list never blocks', () => {
    const policy = createDefaultPasswordPolicy()
    policy.dictionaries = { enabled: false, pwned: true, topList: true, custom: true }
    expect(combineEvaluation(null, [], [{ id: 'pwned', status: 'hit', breachCount: 3 }], policy).decision).not.toBe('reject')
  })
})
