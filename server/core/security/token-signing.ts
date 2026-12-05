import { readKey } from '../config/keys-store'

/** Issuer of every token this app signs. */
export const TOKEN_ISSUER = 'lista-navidena'
export const TOKEN_ALGORITHM = 'HS256'

export function getSigningKey(): Uint8Array {
  return new TextEncoder().encode(readKey('JWT_SECRET'))
}
