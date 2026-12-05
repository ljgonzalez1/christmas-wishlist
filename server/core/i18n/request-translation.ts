import type { H3Event } from 'h3'
import { resolveDeferredMessage } from '#shared/i18n/deferred-messages'
import type { MessageKey, MessageParams } from '#shared/i18n/message-types'
import { translate } from '#shared/i18n/translate'
import { resolveRequestLocale } from './request-locale'

/** A dictionary text in the language of the request. */
export function translateForRequest(event: H3Event | undefined, key: MessageKey, params?: MessageParams): string {
  return translate(resolveRequestLocale(event), key, params)
}

/** A deferred message ("key::{params}") in the language of the request. */
export function translateDeferredForRequest(event: H3Event | undefined, message: string): string {
  return resolveDeferredMessage(resolveRequestLocale(event), message)
}

/** A field may carry several deferred messages, one per line (see combineFieldMessages). */
function translateFieldMessage(event: H3Event | undefined, messages: string): string {
  return messages.split('\n').map(message => translateDeferredForRequest(event, message)).join(' ')
}

export function translateFieldErrors(event: H3Event | undefined, fieldErrors: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(fieldErrors).map(([field, messages]) => [field, translateFieldMessage(event, messages)]))
}
