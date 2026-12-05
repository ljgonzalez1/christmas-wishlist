import { GIFT_PHOTO_MAX_SIDE, GIFT_PHOTO_MIN_SIDE } from '../constants/limits'

/**
 * The smallest gift photo the site accepts (16.10.2): the admin picks it on a slider from 32 × 32 to 8192 × 8192 px
 * (both sides must reach it). The photo is kept fitting 4096 × 4096 whatever it measured: a larger one is sent at a
 * size that still meets the minimum and the server scales it down to 4096.
 */
export const PHOTO_MIN_SIDE_STOPS = [32, 48, 64, 96, 128, 192, 256, 384, 512, 768, 1024, 1536, 2048, 3072, 4096, 6144, 8192] as const
export const DEFAULT_PHOTO_MIN_SIDE = GIFT_PHOTO_MIN_SIDE
/** A very long photo is refused when, fitted to 4096, its short side ends under this (or under the minimum, if lower) */
export const STORED_SHORT_SIDE_FLOOR = 256

export type PhotoSizeVerdict = 'ok' | 'tooSmall' | 'tooLong'

export interface PixelSize {
  width: number
  height: number
}

export function isPhotoMinSide(value: unknown): value is number {
  return (PHOTO_MIN_SIDE_STOPS as readonly unknown[]).includes(value)
}

/** The stored minimum, or the default (256) when it is missing or not one of the slider's values. */
export function readPhotoMinSide(value: unknown): number {
  return isPhotoMinSide(value) ? value : DEFAULT_PHOTO_MIN_SIDE
}

/** The slider position of a minimum (the closest stop). */
export function findPhotoMinSideStop(value: number): number {
  let best = 0
  PHOTO_MIN_SIDE_STOPS.forEach((stop, index) => {
    if (Math.abs(stop - value) < Math.abs(PHOTO_MIN_SIDE_STOPS[best]! - value)) best = index
  })
  return best
}

/** How short the photo's short side may end once it is fitted to 4096. */
export function findStoredFloor(minSide: number): number {
  return Math.min(minSide, STORED_SHORT_SIDE_FLOOR)
}

/** The size the photo is kept at: fitted to 4096, stretched up to it when the server may stretch. */
export function planStoredSize(size: PixelSize, canStretch: boolean): PixelSize {
  const scale = Math.min(GIFT_PHOTO_MAX_SIDE / size.width, GIFT_PHOTO_MAX_SIDE / size.height)
  const factor = canStretch ? scale : Math.min(1, scale)
  return { width: Math.max(1, Math.round(size.width * factor)), height: Math.max(1, Math.round(size.height * factor)) }
}

/** Whether a photo (or the part of it that was framed) may be a gift photo with this minimum. */
export function judgePhotoSize(size: PixelSize, minSide: number, canStretch: boolean): PhotoSizeVerdict {
  if (size.width < minSide || size.height < minSide) return 'tooSmall'
  const stored = planStoredSize(size, canStretch)
  return Math.min(stored.width, stored.height) < findStoredFloor(minSide) ? 'tooLong' : 'ok'
}

/**
 * The size the browser sends: scaled down to fit 4096 (never enlarged), unless that would leave a side under the
 * minimum: then only down to the minimum (the server scales it down to 4096 itself).
 */
export function planUploadSize(size: PixelSize, minSide: number): PixelSize {
  const longest = Math.max(size.width, size.height)
  const shortest = Math.min(size.width, size.height)
  const scale = Math.min(1, Math.max(GIFT_PHOTO_MAX_SIDE / longest, minSide / shortest))
  if (scale >= 1) return { width: size.width, height: size.height }
  // Rounding never takes a side that met the minimum below it
  const fit = (side: number): number => Math.min(side, Math.max(Math.round(side * scale), side >= minSide ? minSide : 1))
  return { width: fit(size.width), height: fit(size.height) }
}
