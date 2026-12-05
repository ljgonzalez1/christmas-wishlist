#!/usr/bin/env node
/**
 * Generates the site's Lottie animations (standard Bodymovin 5.x JSON) from code, so they are reproducible and
 * easy to tweak. Output:
 *   server/assets/site/lottie-<name>.json       → served at /site/…, cached offline by the PWA
 *   server/assets/site/lottie-icon-<name>.json  → button and navigation icons (<LottieIcon>)
 *   app/assets/lottie/tree.json            → the splash animation, bundled so it starts before anything is fetched
 *
 *   node scripts/generate-lottie.mjs
 *
 * The files only use features every Lottie player understands (shape layers, groups, rect/ellipse/star/path,
 * fill/stroke, trim paths, transforms, bezier keyframes, markers).
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { buildTree } from './lottie/tree-animation.mjs'
import { ICON_ANIMATIONS } from './lottie/icon-animations.mjs'
import { buildBell, buildError, buildGift, buildHeart, buildLoader, buildMenu, buildSnowflake, buildSuccess } from './lottie/ui-animations.mjs'
import { buildSummary } from './lottie/summary-animation.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const files = {
  tree: buildTree(),
  loader: buildLoader(),
  success: buildSuccess(),
  error: buildError(),
  gift: buildGift(),
  bell: buildBell(),
  menu: buildMenu(),
  snowflake: buildSnowflake(),
  heart: buildHeart(),
  summary: buildSummary(),
  ...Object.fromEntries(Object.entries(ICON_ANIMATIONS).map(([name, build]) => [`icon-${name}`, build()])),
}

await mkdir(join(root, 'server/assets/site'), { recursive: true })
await mkdir(join(root, 'app/assets/lottie'), { recursive: true })
for (const [name, data] of Object.entries(files)) {
  const json = JSON.stringify(data)
  await writeFile(join(root, 'server/assets/site', `lottie-${name}.json`), json)
  if (name === 'tree') await writeFile(join(root, 'app/assets/lottie/tree.json'), json)
  console.log(`lottie-${name}.json  ${(json.length / 1024).toFixed(1)} KiB`)
}
