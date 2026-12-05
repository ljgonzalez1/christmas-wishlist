import { FIELD_MODES, type FieldMode } from './gift-fields'

/**
 * 16.14.0: the questions of the step-by-step request ("Pedir un regalo") that are not a field of one kind of gift, as
 * the admin sets them. A question answered by a choice that always has an answer (a radio with its default) is only
 * shown ("optional") or hidden ("off": its default answer is used); one typed in may also be recommended or required.
 * A hidden step (every field and question in it hidden) is skipped and its dot never shown.
 */
export const REQUEST_QUESTIONS = [
  'secondStore', 'salePrice', 'amountChoice', 'packName', 'groupName', 'optionality', 'repetition', 'giftcardUnits',
] as const
export type RequestQuestion = typeof REQUEST_QUESTIONS[number]
export type GiftRequestModes = Record<RequestQuestion, FieldMode>

const CHOICE_MODES = ['off', 'optional'] as const satisfies readonly FieldMode[]
const EXTRA_MODES = ['off', 'optional', 'recommended'] as const satisfies readonly FieldMode[]

/** The modes the admin may pick for each question (a choice is only shown or hidden). */
export const REQUEST_QUESTION_MODES: Readonly<Record<RequestQuestion, readonly FieldMode[]>> = {
  // "¿Hay otro lugar que lo venda?" and the price with discount: extras (never required)
  secondStore: EXTRA_MODES,
  salePrice: EXTRA_MODES,
  // "Sorpréndeme / Definir monto" for money and gift cards (hidden: the range is always asked)
  amountChoice: CHOICE_MODES,
  packName: FIELD_MODES,
  // The name of a group inside a pack
  groupName: FIELD_MODES,
  // "¿Es indispensable?" for the items and groups of a pack (hidden: everything is included)
  optionality: CHOICE_MODES,
  // "¿Te sirve recibir varias veces la misma opción?" (hidden: yes, as groups of options always worked)
  repetition: CHOICE_MODES,
  // How many cards of one gift card inside a pack (hidden: one)
  giftcardUnits: CHOICE_MODES,
}

/** A pack's name stays required (as a combined gift's always was); the rest is shown and optional. */
export const DEFAULT_GIFT_REQUEST_MODES: GiftRequestModes = {
  secondStore: 'optional', salePrice: 'optional', amountChoice: 'optional', packName: 'required', groupName: 'optional',
  optionality: 'optional', repetition: 'optional', giftcardUnits: 'off',
}

/** Stored or received modes made valid: anything missing, malformed or not offered for that question takes the default. */
export function normalizeGiftRequestModes(raw: unknown): GiftRequestModes {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<string, unknown>>
  const modes = { ...DEFAULT_GIFT_REQUEST_MODES }
  for (const question of REQUEST_QUESTIONS) {
    const value = source[question]
    if (typeof value === 'string' && REQUEST_QUESTION_MODES[question].includes(value as FieldMode)) modes[question] = value as FieldMode
  }
  return modes
}

export function isQuestionShown(modes: GiftRequestModes, question: RequestQuestion): boolean {
  return modes[question] !== 'off'
}
