import sharp from 'sharp'
import { configureImageDecoders } from './image-processing'

/**
 * sharp's SVG loader stays blocked: uploads never need it (they are sniffed first, and the block is defence in depth
 * against decoder bugs). The server's own drawings (the default avatar, the money and gift card pictures, a company
 * logo already stripped of anything active) lift it only while they are decoded, one at a time.
 */
const SVG_BUFFER_LOADER = ['VipsForeignLoadSvgBuffer']
let queue: Promise<unknown> = Promise.resolve()

/** Runs a decode of a trusted SVG; keep the task to the decode itself so the loader is open as briefly as possible. */
export function decodeWithVectorLoader<TResult>(task: () => Promise<TResult>): Promise<TResult> {
  configureImageDecoders()
  const run = queue.then(async () => {
    sharp.unblock({ operation: SVG_BUFFER_LOADER })
    try {
      return await task()
    }
    finally {
      sharp.block({ operation: SVG_BUFFER_LOADER })
    }
  })
  queue = run.catch(() => undefined)
  return run
}
