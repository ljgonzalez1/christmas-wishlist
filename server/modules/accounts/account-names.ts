import { sanitizeText } from '#shared/text/sanitize-text'

/** Names a person is shown by. The username is private and never used as a display name. */
export interface NamedAccount {
  publicId: string
  name: string | null
  nickname: string | null
}

/** "#" + the first six characters of the public id, for accounts without a name. */
export function buildAnonymousName(publicId: string): string {
  return publicId ? `#${publicId.slice(0, 6).toUpperCase()}` : '#'
}

/** Name, else nickname, else the anonymous name. */
export function getDisplayName(account: NamedAccount): string {
  return sanitizeText(account.name) || sanitizeText(account.nickname) || buildAnonymousName(account.publicId)
}

/** How to address someone informally: nickname first. */
export function getFriendlyName(account: NamedAccount): string {
  return sanitizeText(account.nickname) || getDisplayName(account)
}
