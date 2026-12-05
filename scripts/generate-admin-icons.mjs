/**
 * The admin's icons (16.11.0): the site's icons with a small gear on the lower right, shown while the admin is signed
 * in (favicons, the Apple touch icons and the icons of the installable app's manifest). Made from the icons that
 * scripts/generate-icons.mjs leaves in server/assets/site/ (it runs this at the end); run alone: node scripts/generate-admin-icons.mjs
 */
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = new URL('..', import.meta.url)
const resolveSitePath = fileName => fileURLToPath(new URL(`server/assets/site/${fileName}`, root))

const GOLD = '#f2c14e'
const NIGHT = '#0b1f2a'
const CREAM = '#fffaf1'

function placePoint(centerX, centerY, radius, angle) {
  return `${(centerX + radius * Math.cos(angle)).toFixed(2)} ${(centerY + radius * Math.sin(angle)).toFixed(2)}`
}

/** A gear: eight teeth around a ring with a hole (even-odd), centred on (centerX, centerY). */
function drawGear(centerX, centerY, size) {
  const teeth = 8
  const step = (Math.PI * 2) / teeth
  const outer = size
  const inner = size * 0.74
  const points = []
  for (let tooth = 0; tooth < teeth; tooth++) {
    const angle = tooth * step - Math.PI / 2
    points.push(placePoint(centerX, centerY, inner, angle - step * 0.32), placePoint(centerX, centerY, outer, angle - step * 0.17))
    points.push(placePoint(centerX, centerY, outer, angle + step * 0.17), placePoint(centerX, centerY, inner, angle + step * 0.32))
  }
  const hole = size * 0.34
  const ring = `M${points.join(' L')} Z`
  const opening = `M${centerX - hole} ${centerY} a${hole} ${hole} 0 1 0 ${hole * 2} 0 a${hole} ${hole} 0 1 0 ${-hole * 2} 0 Z`
  return `<path fill-rule="evenodd" d="${ring} ${opening}" fill="${GOLD}"/>`
}

/** The badge in a 512 × 512 drawing: a dark disc with a light edge and the gear. */
function drawBadge(centerX, centerY, radius) {
  return `<g><circle cx="${centerX}" cy="${centerY}" r="${radius}" fill="${NIGHT}" stroke="${CREAM}" stroke-width="${Math.round(radius * 0.14)}"/>${drawGear(centerX, centerY, radius * 0.62)}</g>`
}

const buildBadgeSvg = (centerX, centerY, radius) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${drawBadge(centerX, centerY, radius)}</svg>`)
/** In the corner of square icons; inside the 80 % safe circle of the maskable one */
const CORNER_BADGE = buildBadgeSvg(400, 400, 104)
const SAFE_BADGE = buildBadgeSvg(344, 344, 80)

async function writeWithBadge(source, target, size, badge = CORNER_BADGE) {
  const overlay = await sharp(badge, { density: 300 }).resize(size, size).png().toBuffer()
  await sharp(resolveSitePath(source)).resize(size, size).composite([{ input: overlay }]).png({ compressionLevel: 9 }).toFile(resolveSitePath(target))
}

const favicon = await readFile(resolveSitePath('favicon.svg'), 'utf8')
await writeFile(resolveSitePath('admin-favicon.svg'), favicon.replace(/<\/svg>\s*$/, `${drawBadge(400, 400, 104)}</svg>`))
await writeWithBadge('icon-32.png', 'admin-icon-32.png', 32)
await writeWithBadge('favicon.png', 'admin-favicon.png', 96)
await writeWithBadge('icon-192.png', 'admin-icon-192.png', 192)
await writeWithBadge('icon-512.png', 'admin-icon-512.png', 512)
await writeWithBadge('maskable-512.png', 'admin-maskable-512.png', 512, SAFE_BADGE)
await writeWithBadge('apple-touch-icon.png', 'admin-apple-touch-icon.png', 180)
await writeWithBadge('apple-touch-icon-167.png', 'admin-apple-touch-icon-167.png', 167)
await writeWithBadge('apple-touch-icon-152.png', 'admin-apple-touch-icon-152.png', 152)
console.log('Admin icons generated in server/assets/site/')
