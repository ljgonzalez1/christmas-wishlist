/** 16.14.0: one card of a choice of the request (RequestChoiceCards): its value, title, meaning and picture. */
export interface ChoiceCard<TOption> {
  value: TOption
  title: string
  hint?: string
  emoji?: string
  disabled?: boolean
}
