import type { MessageKey, MessageParams } from '#shared/i18n/message-types'

/** An image problem as a dictionary key: each view translates it into the viewer's language. */
export class ImageError extends Error {
  constructor(readonly messageKey: MessageKey, readonly messageParams?: MessageParams) {
    super(messageKey)
    this.name = 'ImageError'
  }
}

export type Translate = (key: MessageKey, params?: MessageParams) => string

/** The message to show for any failure while preparing an image. */
export function describeImageError(error: unknown, translate: Translate, fallbackKey: MessageKey = 'image.unreadable'): string {
  return error instanceof ImageError ? translate(error.messageKey, error.messageParams) : translate(fallbackKey)
}
