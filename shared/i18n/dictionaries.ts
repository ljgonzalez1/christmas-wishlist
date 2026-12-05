import type { Language, LocaleCode } from './locale-codes'
import type { MessageOverrides, Messages } from './message-types'
import { en } from './messages/en'
import { es } from './messages/es'
import { en_US } from './messages/regional/en-us'
import { es_ES } from './messages/regional/es-es'
import { es_MX } from './messages/regional/es-mx'

/** Complete dictionary of each language (`messages/<language>/`, one file per section). */
export const BASE_DICTIONARIES: Record<Language, Messages> = { es, en }

/** Regional vocabulary layered over the base dictionary (`messages/regional/`; empty for the base locales). */
export const REGIONAL_OVERRIDES: Record<LocaleCode, MessageOverrides> = {
  es_CL: {}, es_ES, es_MX, en_GB: {}, en_US,
}

type DictionaryNode = string | { [key: string]: DictionaryNode | undefined } | undefined

/** The text at a dotted key, or undefined. */
export function findMessage(dictionary: MessageOverrides | Messages, key: string): string | undefined {
  let node: DictionaryNode = dictionary as DictionaryNode
  for (const part of key.split('.')) {
    if (!node || typeof node !== 'object') return undefined
    node = node[part]
  }
  return typeof node === 'string' ? node : undefined
}
