import type { MessageKey } from '#shared/i18n/message-types'
import { findGroup, type RequestDraft } from './draft'
import { findGroupProblem, findPackProblem, type PackProblem } from './pack-structure'
import type { StepRef } from './route'
import type { RequestRules } from './visibility'

/**
 * 16.14.0: what keeps a screen that is not a gift's from going on (a gift's screens use checks.ts): the group of
 * options, the pack and its groups, and the final confirmation. null: it may go on.
 */
const PACK_PROBLEMS: Record<PackProblem, MessageKey> = {
  empty: 'giftRequest.problem.empty',
  unfinished: 'giftRequest.problem.unfinished',
  allOptional: 'giftRequest.problem.allOptional',
  tooManyPicks: 'giftRequest.problem.tooManyPicks',
  tooManyUnits: 'giftRequest.problem.tooManyUnits',
  tooManyParts: 'giftRequest.problem.tooManyParts',
  groupsInChoice: 'giftRequest.problem.groupsInChoice',
}

function isNameMissing(name: string, mode: string): boolean {
  return mode === 'required' && !name.trim()
}

function findOptionsProblem(draft: RequestDraft): MessageKey | null {
  const options = draft.options
  if (options.choice === 'new' && !options.name.trim()) return 'validation.groupName'
  if (options.choice === 'existing' && !options.groupId) return 'validation.groupName'
  return options.total < 1 ? 'validation.outOfRange' : null
}

export function findStepProblem(draft: RequestDraft, step: StepRef, rules: RequestRules): MessageKey | null {
  if (step.id === 'optionsGroup') return findOptionsProblem(draft)
  if (step.id === 'pack') {
    if (isNameMissing(draft.pack.name, rules.giftRequestModes.packName)) return 'giftRequest.problem.packName'
    const problem = findPackProblem(draft.pack)
    return problem ? PACK_PROBLEMS[problem] : null
  }
  if (step.id === 'group') {
    const group = findGroup(draft, step.groupKey)
    if (!group) return null
    if (isNameMissing(group.label, rules.giftRequestModes.groupName)) return 'giftRequest.problem.groupName'
    const problem = findGroupProblem(group)
    return problem ? PACK_PROBLEMS[problem] : null
  }
  if (step.id === 'finish' && !draft.acknowledged) return 'validation.acknowledgeNoGuarantee'
  return null
}
