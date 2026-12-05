const LARGEST_COPY = 1024

export interface ServedSize {
  /** The copy that answers (null: the stored photo) */
  side: number | null
  /** The photo stands in for a copy not made yet: nobody keeps it as that size */
  isStandIn: boolean
}

/**
 * Which file answers. Gift photos have every copy (stretched when smaller, 16.3): until one is made, the next larger
 * copy stands in for it (16.10.2: the 64 and 128 px copies of older photos are made in the background; meanwhile the
 * 256 px one answers, not the whole photo), or the photo when there is none; one stored smaller than its 1024 copy
 * (saved before 16.3 without stretching) answers its whole size with that copy. A profile photo smaller than the size
 * asked IS that size (its 256, 512 and 1024: the 256 px photo); its 16 and 64 px copies (16.4) are stood in for the
 * same way until the background job makes them.
 */
export function chooseServedSize(image: { kind: string, width: number, height: number, variants: number[] | null }, requestedSide: number | null): ServedSize {
  const variants = image.variants ?? []
  const canStretch = image.kind !== 'avatar'
  const longest = Math.max(image.width, image.height)
  if (requestedSide === null) {
    const isSmall = canStretch && longest < LARGEST_COPY
    return { side: isSmall && variants.includes(LARGEST_COPY) ? LARGEST_COPY : null, isStandIn: isSmall && !variants.includes(LARGEST_COPY) }
  }
  if (variants.includes(requestedSide)) return { side: requestedSide, isStandIn: false }
  const isAlreadyThatSize = !canStretch && longest <= requestedSide
  if (isAlreadyThatSize) return { side: null, isStandIn: false }
  const nextLarger = variants.filter(side => side > requestedSide).sort((first, second) => first - second)[0]
  return { side: nextLarger ?? null, isStandIn: true }
}
