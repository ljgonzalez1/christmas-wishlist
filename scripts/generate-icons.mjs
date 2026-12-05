/**
 * Generates the site assets in server/assets/site/ (uploaded to S3 "_site/" on start-up and served at
 * /site/…; /favicon.svg, /favicon.png and /favicon.ico are root aliases): every icon for Windows, macOS,
 * iOS/iPadOS (Safari), Android and Linux desktops, favicons, backgrounds, the Open Graph banner and e-mail images.
 * Usage: yarn icons   (the Lottie animations come from scripts/generate-lottie.mjs: yarn lottie)
 */
import { copyFile, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
// The app's one WebP quality (Node ≥ 22.18 loads the TypeScript config directly)
import { SHARP_WEBP_OPTIONS } from '../shared/config/webp.ts'

const root = new URL('..', import.meta.url)
const resolveSourcePath = fileName => fileURLToPath(new URL(`assets-src/${fileName}`, root))
const resolveOutputPath = fileName => fileURLToPath(new URL(`server/assets/site/${fileName}`, root))
/** The pictures the first paint needs (hero, lights): bundled by the build (/_nuxt/…), not kept in the assets bucket */
const resolveBuildAssetPath = fileName => fileURLToPath(new URL(`app/assets/site/${fileName}`, root))

const RED = '#d2283f'
const RED_DARK = '#a8102b'
const GOLD = '#e8b02a'
const GREEN = '#0f3d2e'
const CREAM = '#fffaf1'

/** Flat, bold gift (no gradients or fine details): works well with iOS icon modes (dark/tinted). */
function drawGiftGlyph({ box = RED, lid = RED_DARK, ribbon = GOLD, star = GOLD } = {}) {
  return `
  <rect x="140" y="250" width="232" height="170" rx="26" fill="${box}"/>
  <rect x="118" y="196" width="276" height="72" rx="22" fill="${lid}"/>
  <rect x="234" y="196" width="44" height="224" fill="${ribbon}"/>
  <path d="M256 196c-26-60-112-70-112-24 0 30 62 30 112 24zM256 196c26-60 112-70 112-24 0 30-62 30-112 24z" fill="${ribbon}"/>
  <path d="M398 70l14 38 40 2-31 25 11 39-34-22-34 22 11-39-31-25 40-2z" fill="${star}"/>`
}
const buildSvg = (body, background = null, radius = 0) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${background ? `<rect width="512" height="512" rx="${radius}" fill="${background}"/>` : ''}${body}</svg>`)

const scaleGlyph = (body, scale) => `<g transform="translate(${256 - 256 * scale} ${256 - 256 * scale}) scale(${scale})">${body}</g>`

const appIcon = buildSvg(scaleGlyph(drawGiftGlyph(), 1), GREEN, 112)
const writePng = async (input, size, file, flattenOn) => {
  let image = sharp(input, { density: 300 }).resize(size, size)
  if (flattenOn) image = image.flatten({ background: flattenOn })
  await image.writePng({ compressionLevel: 9 }).toFile(resolveOutputPath(file))
}

// App icon (manifest "any": Chromium on Windows, Linux, ChromeOS, macOS) and favicons
await writeFile(resolveOutputPath('favicon.svg'), appIcon)
await writePng(appIcon, 16, 'icon-16.png')
await writePng(appIcon, 32, 'icon-32.png')
await writePng(appIcon, 48, 'icon-48.png')
await writePng(appIcon, 96, 'favicon.png')
await writePng(appIcon, 192, 'icon-192.png')
await writePng(appIcon, 512, 'icon-512.png')
// macOS (Safari "Add to Dock" uses the apple-touch-icon; large size for crisp Dock icons on Retina)
await writePng(appIcon, 1024, 'icon-1024.png')
// Windows: pinned-site tile (browserconfig.xml) on the brand colour
await writePng(buildSvg(scaleGlyph(drawGiftGlyph(), 0.62), GREEN), 150, 'mstile-150.png', GREEN)

// iOS/iPadOS (Safari): full-bleed apple-touch-icon, light background, flat colours (iOS applies dark/clear/tinted)
const appleIcon = buildSvg(scaleGlyph(drawGiftGlyph(), 0.86), CREAM)
await writePng(appleIcon, 180, 'apple-touch-icon.png', CREAM)
await writePng(appleIcon, 167, 'apple-touch-icon-167.png', CREAM)
await writePng(appleIcon, 152, 'apple-touch-icon-152.png', CREAM)
await writePng(appleIcon, 120, 'apple-touch-icon-120.png', CREAM)

// Android: maskable (80 % safe zone) and monochrome (themed icons, Android 13+)
await writePng(buildSvg(scaleGlyph(drawGiftGlyph(), 0.72), GREEN), 512, 'maskable-512.png', GREEN)
await writePng(buildSvg(scaleGlyph(drawGiftGlyph({ box: '#fff', lid: '#fff', ribbon: '#000', star: '#fff' }), 0.72)), 512, 'monochrome-512.png')

// favicon.ico (16, 32, 48) — Windows/legacy browsers
const sizes = [16, 32, 48]
const pngs = await Promise.all(sizes.map(size => sharp(appIcon, { density: 300 }).resize(size, size).writePng().toBuffer()))
const header = Buffer.alloc(6 + 16 * sizes.length)
header.writeUInt16LE(0, 0)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(sizes.length, 4)
let offset = header.length
sizes.forEach((size, index) => {
  const entry = 6 + index * 16
  header.writeUInt8(size, entry)
  header.writeUInt8(size, entry + 1)
  header.writeUInt16LE(1, entry + 4)
  header.writeUInt16LE(32, entry + 6)
  header.writeUInt32LE(pngs[index].length, entry + 8)
  header.writeUInt32LE(offset, entry + 12)
  offset += pngs[index].length
})
await writeFile(resolveOutputPath('favicon.ico'), Buffer.concat([header, ...pngs]))
await writeFile(resolveOutputPath('safari-pinned-tab.svg'), buildSvg(drawGiftGlyph({ box: '#000', lid: '#000', ribbon: '#000', star: '#000' })))

// Backgrounds (16.5): the photo slightly blurred — still recognisable, soft — made once here so phones never need a
// strong live blur filter (the page's translucent overlay goes on top). ~25–35 KB each.
const hero = await readFile(resolveSourcePath('christmas-hero.jpg'))
const HERO_WEBP = { ...SHARP_WEBP_OPTIONS, quality: 72, effort: 6 }
const createBlurredHero = (width, height, options = {}) => sharp(hero).resize(width, height, { fit: 'cover', ...options })
  .blur(Math.max(2, Math.round(width / 240))).modulate({ saturation: 1.12 }).webp(HERO_WEBP)
await createBlurredHero(1920, 1080).toFile(resolveBuildAssetPath('hero-1920.webp'))
await createBlurredHero(960, 1280, { position: 'right' }).toFile(resolveBuildAssetPath('hero-960.webp'))
await createBlurredHero(1280, 720).toFile(resolveBuildAssetPath('hero-landscape.webp'))

// Open Graph banners: scripts/generate-social-images.mjs (one per language, with text)

// ---------- E-mail ----------
/** A string of Christmas lights along a wavy wire (SVG markup). */
const drawLights = (width, wireTop, bulbCount) => {
  const colors = [RED, GOLD, '#2aa774', '#4f8fe8', '#f05a72']
  let markup = `<path d="M0 ${wireTop} Q ${width / 4} ${wireTop + 14} ${width / 2} ${wireTop} T ${width} ${wireTop}" fill="none" stroke="#2b3a33" stroke-width="3"/>`
  for (let bulb = 0; bulb < bulbCount; bulb++) {
    const left = (width / bulbCount) * (bulb + 0.5)
    const top = wireTop + Math.sin((left / width) * Math.PI * 2) * 6 + 8
    markup += `<rect x="${left - 7}" y="${top - 2}" width="14" height="8" rx="2" fill="#2b3a33"/><ellipse cx="${left}" cy="${top + 16}" rx="10" ry="14" fill="${colors[bulb % colors.length]}"/>`
  }
  return markup
}
const headerOverlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="360">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07131f" stop-opacity=".25"/><stop offset="1" stop-color="#07131f" stop-opacity=".55"/></linearGradient></defs>
  <rect width="1200" height="360" fill="url(#g)"/>${drawLights(1200, 6, 22)}
  <rect x="490" y="70" width="220" height="220" rx="60" fill="#ffffff" fill-opacity=".18" stroke="#ffffff" stroke-opacity=".5" stroke-width="3"/>
</svg>`)
const headerIcon = await sharp(appIcon, { density: 300 }).resize(180, 180).writePng().toBuffer()
await sharp(hero).resize(1200, 360, { fit: 'cover', position: 'centre' }).composite([{ input: headerOverlay }, { input: headerIcon, top: 90, left: 510 }])
  .jpeg({ quality: 76, mozjpeg: true }).toFile(resolveOutputPath('mail-header.jpg'))
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="56">${drawLights(1040, 4, 20)}</svg>`)).writePng().toFile(resolveOutputPath('mail-divider.png'))
await writePng(appIcon, 88, 'mail-footer.png')

const ICONS = {
  gift: drawGiftGlyph({ box: '#fff', lid: '#ffe3e8', ribbon: GOLD, star: '#fff4cc' }),
  mail: '<rect x="96" y="150" width="320" height="220" rx="28" fill="#fff"/><path d="M110 172l146 112 146-112" fill="none" stroke="#a8102b" stroke-width="26" stroke-linejoin="round" stroke-linecap="round"/>',
  lock: '<rect x="130" y="230" width="252" height="180" rx="34" fill="#fff"/><path d="M178 236v-46a78 78 0 0 1 156 0v46" fill="none" stroke="#fff" stroke-width="34" stroke-linecap="round"/><circle cx="256" cy="308" r="24" fill="#a8102b"/><rect x="246" y="316" width="20" height="44" rx="8" fill="#a8102b"/>',
  key: '<circle cx="196" cy="256" r="84" fill="none" stroke="#fff" stroke-width="40"/><path d="M270 256h152M376 256v54M420 256v40" stroke="#fff" stroke-width="40" stroke-linecap="round"/>',
  check: '<path d="M150 266l70 70 142-150" fill="none" stroke="#fff" stroke-width="48" stroke-linecap="round" stroke-linejoin="round"/>',
  bell: '<path d="M256 112c-66 0-110 50-110 116v72l-34 46h288l-34-46v-72c0-66-44-116-110-116z" fill="#fff"/><circle cx="256" cy="384" r="34" fill="#fff"/><circle cx="256" cy="100" r="18" fill="#fff"/>',
  split: '<g transform="translate(-70 30) scale(.62)">' + drawGiftGlyph({ box: '#fff', lid: '#ffe3e8', ribbon: GOLD, star: 'none' }) + '</g><g transform="translate(180 120) scale(.62)">' + drawGiftGlyph({ box: '#fff', lid: '#ffe3e8', ribbon: GOLD, star: 'none' }) + '</g>',
  cross: '<path d="M170 170l172 172M342 170L170 342" stroke="#fff" stroke-width="48" stroke-linecap="round"/>',
  star: '<path d="M256 96l42 96 104 10-79 69 24 102-91-54-91 54 24-102-79-69 104-10z" fill="#fff"/>',
  snow: '<g stroke="#fff" stroke-width="30" stroke-linecap="round"><path d="M256 110v292M130 183l252 146M130 329l252-146"/><path d="M216 130l40 32 40-32M216 382l40-32 40 32"/></g>',
  coin: '<circle cx="256" cy="256" r="150" fill="#fff"/><circle cx="256" cy="256" r="100" fill="none" stroke="#c9971a" stroke-width="20"/><path d="M256 196v120M226 226h60M226 286h60" stroke="#c9971a" stroke-width="24" stroke-linecap="round"/>',
}
for (const [name, body] of Object.entries(ICONS)) {
  const background = name === 'check' ? '#157a47' : name === 'cross' ? '#6b6457' : name === 'coin' || name === 'star' ? '#c9971a' : RED
  await sharp(buildSvg(body, background, 120), { density: 200 }).resize(176, 176).writePng({ compressionLevel: 9 }).toFile(resolveOutputPath(`mail-icon-${name}.png`))
}

await copyFile(resolveSourcePath('LICENSE-mountains-of-christmas.txt'), resolveOutputPath('license-mountains-of-christmas.txt'))
console.log('Site assets generated in server/assets/site/')
// 16.11.0: the same icons with the admin's gear, made from the ones just written
await import('./generate-admin-icons.mjs')
