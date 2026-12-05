import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * The pictures' sources (server/card-art): the money and gift card SVGs and the fonts their words are drawn with.
 * In Docker they are copied to CARD_ART_DIR; elsewhere (development, native installs) they are read where they live.
 * Kept out of Nitro's server assets on purpose: they are only read here, never served nor bundled.
 */
export const CARD_ART_FILES = {
  giftcard: 'gift-giftcard.svg',
  money: 'gift-money.svg',
  serif: ['gelasio-latin-400-normal.woff', 'gelasio-latin-ext-400-normal.woff'],
  sans: ['arimo-latin-400-normal.woff', 'arimo-latin-ext-400-normal.woff'],
  sansBold: ['arimo-latin-700-normal.woff', 'arimo-latin-ext-700-normal.woff'],
} as const

function findArtDirectory(): string {
  const configured = process.env.CARD_ART_DIR
  if (configured) return configured
  return join(process.cwd(), 'server', 'card-art')
}

const cache = new Map<string, Promise<Buffer>>()

/** A file of the folder, read once (the folder's files never change while the server runs). */
export function readArtFile(name: string): Promise<Buffer> {
  const cached = cache.get(name) ?? readFile(join(findArtDirectory(), name))
  cache.set(name, cached.catch((error: unknown) => {
    cache.delete(name)
    throw error
  }))
  return cached
}

/** Whether the folder is where it should be (start-up warns otherwise: money and gift cards would lack pictures). */
export function hasArtDirectory(): boolean {
  return existsSync(join(findArtDirectory(), CARD_ART_FILES.giftcard))
}
