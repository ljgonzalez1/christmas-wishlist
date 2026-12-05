import type { MessageKey, MessageParams } from '../i18n/message-types'
import {
  CHARACTER_CLASS_IDS, countClassCharacters, countClassGroups, countDistinctClassCharacters, findForbiddenCharacters,
  HIDDEN_CHARACTER_PATTERN, type CharacterClassId, type CharacterClassifier,
} from './characters'
import { sumRequiredClassMinimums, type CharacterClassRule, type PasswordRules } from './rule-config'

export type PasswordCheckId
  = | 'empty' | 'length' | 'max_length' | `${CharacterClassId}_count` | 'edges' | 'symbol_edges' | 'upper_start'
    | 'charset' | 'control' | 'not_email'

/** The password being checked, prepared once. */
export interface PasswordSubject {
  text: string
  /** Code points (an emoji is one character) */
  characters: readonly string[]
  email: string | null
  classify: CharacterClassifier
}

export interface RequirementMessage {
  key: MessageKey
  params: MessageParams
}

/** One line of the checklist people see: the policy already reduced to what actually matters. */
export interface PasswordRequirement {
  id: PasswordCheckId
  message: RequirementMessage
  /** Listed only when it fails (rules the admin chose not to tell upfront, technical limits) */
  isHiddenUntilFailed: boolean
  isMet: (subject: PasswordSubject) => boolean
}

/** What a class rule really asks for once contradictions are removed. */
export interface ClassRequirement {
  classId: CharacterClassId
  minimum: number
  isDistinct: boolean
  isSeparated: boolean
  isShownUpfront: boolean
}

type ClassMessageVariant = 'count' | 'countDistinct' | 'countSeparated' | 'countDistinctSeparated' | 'pairDistinct' | 'pairSeparated' | 'pairDistinctSeparated'

/**
 * Simplifies a class rule: a class that is not required asks for nothing, and with a minimum of 1 neither "two
 * different" nor "not all together" can apply, so both drop out.
 */
export function resolveClassRequirement(classId: CharacterClassId, rule: CharacterClassRule): ClassRequirement | null {
  if (!rule.required || rule.minimum < 1) return null
  const isPlural = rule.minimum >= 2
  return {
    classId, minimum: rule.minimum, isShownUpfront: rule.showUpfront,
    isDistinct: isPlural && rule.requireDistinct, isSeparated: isPlural && rule.requireSeparated,
  }
}

function selectClassVariant(requirement: ClassRequirement): ClassMessageVariant {
  const { minimum, isDistinct, isSeparated } = requirement
  if (!isDistinct && !isSeparated) return 'count'
  // With exactly two, one short sentence says it all: "2 different uppercase letters, apart"
  if (minimum === 2) return isDistinct && isSeparated ? 'pairDistinctSeparated' : isDistinct ? 'pairDistinct' : 'pairSeparated'
  return isDistinct && isSeparated ? 'countDistinctSeparated' : isDistinct ? 'countDistinct' : 'countSeparated'
}

/** One line per class, whatever combination of minimum, "different" and "not together" applies. */
function buildClassRequirement(requirement: ClassRequirement): PasswordRequirement {
  const { classId, minimum, isDistinct, isSeparated } = requirement
  return {
    id: `${classId}_count`,
    message: { key: `password.rule.${classId}.${selectClassVariant(requirement)}` as MessageKey, params: { count: minimum } },
    isHiddenUntilFailed: !requirement.isShownUpfront,
    isMet: subject => countClassCharacters(subject.characters, classId, subject.classify) >= minimum
      && (!isDistinct || countDistinctClassCharacters(subject.characters, classId, subject.classify) >= 2)
      && (!isSeparated || countClassGroups(subject.characters, classId, subject.classify) >= 2),
  }
}

function listClassRequirements(rules: PasswordRules): ClassRequirement[] {
  return CHARACTER_CLASS_IDS.map(classId => resolveClassRequirement(classId, rules.classes[classId]))
    .filter((requirement): requirement is ClassRequirement => requirement !== null)
}

/**
 * Told upfront: one line ("between 12 and 15 characters", or only "up to 15" when the classes already force the
 * minimum). Not told upfront: each limit appears only when broken.
 */
function buildLengthRequirements(rules: PasswordRules): PasswordRequirement[] {
  const { minimum, maximum, showUpfront } = rules.length
  const isMinimumForced = sumRequiredClassMinimums(rules) >= minimum
  const isLongEnough = (subject: PasswordSubject) => subject.characters.length >= minimum
  const isShortEnough = (subject: PasswordSubject) => subject.characters.length <= maximum
  if (showUpfront) {
    const key: MessageKey = isMinimumForced ? 'password.rule.lengthUpTo' : minimum === maximum ? 'password.rule.lengthExact' : 'password.rule.lengthRange'
    return [{ id: 'length', message: { key, params: { min: minimum, max: maximum } }, isHiddenUntilFailed: false, isMet: subject => isLongEnough(subject) && isShortEnough(subject) }]
  }
  return [
    { id: 'length', message: { key: 'password.rule.length', params: { count: minimum } }, isHiddenUntilFailed: true, isMet: isLongEnough },
    { id: 'max_length', message: { key: 'password.rule.max_length', params: { max: maximum } }, isHiddenUntilFailed: true, isMet: isShortEnough },
  ]
}

function isEmail(subject: PasswordSubject): boolean {
  const email = (subject.email ?? '').trim().toLowerCase()
  return email.length > 0 && subject.text.trim().toLowerCase() === email
}

const isSymbolFirst = (subject: PasswordSubject) => subject.characters.length > 0 && subject.classify(subject.characters[0]!) === 'symbol'
const isSymbolLast = (subject: PasswordSubject) => subject.characters.length > 0 && subject.classify(subject.characters[subject.characters.length - 1]!) === 'symbol'
const isUppercaseFirst = (subject: PasswordSubject) => subject.characters.length > 0 && subject.classify(subject.characters[0]!) === 'upper'

/** Both edge rules told upfront read as one line; otherwise each stands (or hides) on its own. */
function buildEdgeRequirements(rules: PasswordRules): PasswordRequirement[] {
  const symbols = rules.noSymbolAtEdges
  const upper = rules.noUppercaseFirst
  const symbolRequirement: PasswordRequirement = {
    id: 'symbol_edges', message: { key: 'password.rule.symbol_edges', params: {} }, isHiddenUntilFailed: !symbols.showUpfront,
    isMet: subject => !isSymbolFirst(subject) && !isSymbolLast(subject),
  }
  const upperRequirement: PasswordRequirement = {
    id: 'upper_start', message: { key: 'password.rule.upper_start', params: {} }, isHiddenUntilFailed: !upper.showUpfront,
    isMet: subject => !isUppercaseFirst(subject),
  }
  if (symbols.enabled && upper.enabled && symbols.showUpfront && upper.showUpfront) {
    return [{ id: 'edges', message: { key: 'password.rule.edges', params: {} }, isHiddenUntilFailed: false, isMet: subject => symbolRequirement.isMet(subject) && upperRequirement.isMet(subject) }]
  }
  return [...(symbols.enabled ? [symbolRequirement] : []), ...(upper.enabled ? [upperRequirement] : [])]
}

/** Always enforced, shown only when broken (the technical 255-character maximum is part of the length rule). */
function buildTechnicalRequirements(rules: PasswordRules): PasswordRequirement[] {
  const requirements: PasswordRequirement[] = [
    { id: 'empty', message: { key: 'password.rule.empty', params: {} }, isHiddenUntilFailed: true, isMet: subject => subject.characters.length > 0 },
    { id: 'control', message: { key: 'password.rule.control', params: {} }, isHiddenUntilFailed: true, isMet: subject => !HIDDEN_CHARACTER_PATTERN.test(subject.text) },
  ]
  if (rules.onlyAcceptedCharacters) {
    requirements.push({ id: 'charset', message: { key: 'password.rule.charset', params: {} }, isHiddenUntilFailed: true, isMet: subject => findForbiddenCharacters(subject.characters, subject.classify).length === 0 })
  }
  if (rules.notEmail.enabled) {
    requirements.push({ id: 'not_email', message: { key: 'password.rule.not_email', params: {} }, isHiddenUntilFailed: !rules.notEmail.showUpfront, isMet: subject => !isEmail(subject) })
  }
  return requirements
}

/** The checklist derived from the policy, simplified, in display order. */
export function listPasswordRequirements(rules: PasswordRules): PasswordRequirement[] {
  return [
    ...buildLengthRequirements(rules),
    ...listClassRequirements(rules).map(buildClassRequirement),
    ...buildEdgeRequirements(rules),
    ...buildTechnicalRequirements(rules),
  ]
}
