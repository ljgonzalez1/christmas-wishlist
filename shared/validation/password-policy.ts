import { PASSWORDS } from '../config/passwords'
import { STRENGTH_CATEGORIES } from '../password/categories'
import { CHARACTER_CLASS_IDS, PASSWORD_MAX_LENGTH, SYMBOL_CATALOG, type CharacterClassId } from '../password/characters'
import { ENGINE_IDS, type EngineId } from '../password/engine-ids'
import { findRuleContradictions, type PasswordRules } from '../password/rule-config'
import { z } from './primitives'

const toggleRuleSchema = z.strictObject({ enabled: z.boolean(), showUpfront: z.boolean() })

const classRuleSchema = z.strictObject({
  required: z.boolean(),
  minimum: z.number().int().min(1).max(PASSWORDS.classMinimumMax),
  requireDistinct: z.boolean(),
  requireSeparated: z.boolean(),
  showUpfront: z.boolean(),
})
const classesShape = Object.fromEntries(CHARACTER_CLASS_IDS.map(classId => [classId, classRuleSchema])) as Record<CharacterClassId, typeof classRuleSchema>
const catalogSymbols = new Set(Array.from(SYMBOL_CATALOG))

export const passwordRulesSchema = z.strictObject({
  length: z.strictObject({
    minimum: z.number().int().min(1).max(PASSWORDS.lengthMinimumMax),
    maximum: z.number().int().min(1).max(PASSWORD_MAX_LENGTH),
    showUpfront: z.boolean(),
  }),
  classes: z.strictObject(classesShape),
  allowedSymbols: z.string().max(SYMBOL_CATALOG.length * 2).refine(symbols => Array.from(symbols).every(symbol => catalogSymbols.has(symbol)), 'validation.passwordSymbols'),
  onlyAcceptedCharacters: z.boolean(),
  noSymbolAtEdges: toggleRuleSchema,
  noUppercaseFirst: toggleRuleSchema,
  notEmail: toggleRuleSchema,
}).refine(rules => findRuleContradictions(rules as PasswordRules).length === 0, 'validation.passwordRulesContradict')

const engineShape = Object.fromEntries(ENGINE_IDS.map(id => [id, z.strictObject({
  enabled: z.boolean(),
  weight: z.number().min(PASSWORDS.weight.min).max(PASSWORDS.weight.max),
})])) as Record<EngineId, z.ZodObject<{ enabled: z.ZodBoolean, weight: z.ZodNumber }>>

/** Members' password policy, edited in Administration → Passwords. */
export const passwordPolicySchema = z.strictObject({
  rules: passwordRulesSchema,
  strength: z.strictObject({
    enabled: z.boolean(),
    lambda: z.number().min(PASSWORDS.lambda.min).max(PASSWORDS.lambda.max),
    minCategory: z.enum(STRENGTH_CATEGORIES),
    engines: z.strictObject(engineShape),
  }),
  dictionaries: z.strictObject({ enabled: z.boolean(), pwned: z.boolean(), topList: z.boolean(), custom: z.boolean() }),
})

/** The admin's tester: a password evaluated on the server, optionally with a draft policy. */
export const passwordTestSchema = z.strictObject({
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH * 4),
  policy: passwordPolicySchema.optional(),
})
