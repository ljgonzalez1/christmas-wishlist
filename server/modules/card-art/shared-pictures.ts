import { computeSha256 } from '#server/core/security/tokens'
import { adoptDrawnPicture, type ProcessedImage } from '../images/image-processing'
import { buildArtKey } from '../storage/file-keys'
import { keepArtPicture, recordArtUse, readArtPicture } from './art-store'
import { CARD_ART_FILES, readArtFile } from './card-art-files'
import { composeGenericCard } from './card-composer'
import { renderPicture } from './card-rasterizer'
import { readMoneyTemplate } from './card-template'

/**
 * The pictures every gift of a kind shares: bills and coins for money, the generic card (no logo layer) for gift
 * cards. Drawn once from server/card-art by the background job, kept in the file store under the fingerprint of what
 * they were drawn from (a release with other drawings draws them again) and in memory. Each gift still stores its own
 * copy, like an uploaded photo (same sizes, caching and clean-up).
 */
export type SharedPictureName = 'money' | 'giftcard'

/** Bumped whenever the drawing code changes how a picture looks: every picture is drawn again. */
export const ART_RENDER_VERSION = '16.1.0-1'
const LONG_SIDES: Record<SharedPictureName, number> = { money: 1024, giftcard: 1600 }
const FINGERPRINT_LENGTH = 16
const fingerprints = new Map<SharedPictureName, Promise<string>>()
const ready = new Map<SharedPictureName, ProcessedImage>()
const drawing = new Map<SharedPictureName, Promise<ProcessedImage>>()

/** Hex fingerprint of a drawing's source, version and size (also part of every gift's "drawn from"). */
export function computeSharedFingerprint(name: SharedPictureName): Promise<string> {
  const known = fingerprints.get(name) ?? readArtFile(CARD_ART_FILES[name]).then(source =>
    computeSha256(Buffer.concat([source, Buffer.from(`|${ART_RENDER_VERSION}|${LONG_SIDES[name]}`)])).slice(0, FINGERPRINT_LENGTH))
  fingerprints.set(name, known)
  return known
}

/** One value for all the drawings of this release: a gift drawn with another one is drawn again. */
export async function computeArtVersion(): Promise<string> {
  const [money, giftcard] = await Promise.all([computeSharedFingerprint('money'), computeSharedFingerprint('giftcard')])
  return computeSha256(`${money}:${giftcard}`).slice(0, FINGERPRINT_LENGTH)
}

/** The picture when it was already drawn (memory, else the file store); null while it still has to be drawn. */
export async function findSharedPicture(name: SharedPictureName): Promise<ProcessedImage | null> {
  const key = buildArtKey('gifts', name, await computeSharedFingerprint(name))
  const known = ready.get(name)
  if (known) {
    recordArtUse('gifts', key)
    return known
  }
  const stored = await readArtPicture('gifts', key)
  if (!stored) return null
  const image = adoptDrawnPicture(stored)
  ready.set(name, image)
  return image
}

async function drawAndKeep(name: SharedPictureName): Promise<ProcessedImage> {
  const found = await findSharedPicture(name)
  if (found) return found
  const svg = name === 'money' ? await readMoneyTemplate() : await composeGenericCard()
  const picture = await renderPicture(svg, LONG_SIDES[name])
  await keepArtPicture('gifts', buildArtKey('gifts', name, await computeSharedFingerprint(name)), picture, name)
  const image = adoptDrawnPicture(picture)
  ready.set(name, image)
  return image
}

/** The picture, drawn now when needed (seconds of CPU: only the background job asks for it). */
export function drawSharedPicture(name: SharedPictureName): Promise<ProcessedImage> {
  const pending = drawing.get(name) ?? drawAndKeep(name).finally(() => drawing.delete(name))
  drawing.set(name, pending)
  return pending
}
