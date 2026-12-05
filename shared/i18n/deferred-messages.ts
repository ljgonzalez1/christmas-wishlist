import type { LocaleCode } from './locale-codes'
import type { MessageKey, MessageParams } from './message-types'
import { translate } from './translate'

/**
 * Deferred messages travel as "key::{json params}" (shared validation, API errors) and are translated by whoever
 * shows them, in the viewer's language. A parameter written "@some.key" is itself translated.
 */
const SEPARATOR = '::'
const KEY_PATTERN = /^[a-zA-Z_.]+$/
const KEY_REFERENCE_PATTERN = /^@[a-zA-Z_.]+$/

export function createDeferredMessage(key: MessageKey, params?: MessageParams): string {
  return params ? `${key}${SEPARATOR}${JSON.stringify(params)}` : key
}

function parseParams(serialized: string): MessageParams | undefined {
  try {
    const parsed: unknown = JSON.parse(serialized)
    return parsed && typeof parsed === 'object' ? parsed as MessageParams : undefined
  }
  catch {
    return undefined
  }
}

function translateKeyReferences(locale: LocaleCode, params: MessageParams): MessageParams {
  const translated: MessageParams = {}
  for (const [name, value] of Object.entries(params)) {
    const isReference = typeof value === 'string' && KEY_REFERENCE_PATTERN.test(value)
    translated[name] = isReference ? translate(locale, value.slice(1) as MessageKey) : value
  }
  return translated
}

/** The message in the locale; a text that is not a deferred message comes back unchanged. */
export function resolveDeferredMessage(locale: LocaleCode, message: string): string {
  const separatorIndex = message.indexOf(SEPARATOR)
  const key = separatorIndex >= 0 ? message.slice(0, separatorIndex) : message
  if (!KEY_PATTERN.test(key)) return message
  const params = separatorIndex >= 0 ? parseParams(message.slice(separatorIndex + SEPARATOR.length)) : undefined
  const text = translate(locale, key as MessageKey, params && translateKeyReferences(locale, params))
  return text === key ? message : text
}
