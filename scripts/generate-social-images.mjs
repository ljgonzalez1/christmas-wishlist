#!/usr/bin/env node
/**
 * Link previews (Open Graph / X / WhatsApp / Telegram / Slack…): one 1200×630 banner per language with a short
 * tagline (never the site name, which the admin can change: the name travels in og:title), the app icon and the
 * festive background. Output: server/assets/site/og-<language>.jpg (< 300 KB, what WhatsApp still previews).
 *
 *   node scripts/generate-social-images.mjs
 *
 * Text is drawn with the fonts installed on the machine that runs this script (Poppins / DM Sans if present).
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = new URL('..', import.meta.url)
const resolveSourcePath = fileName => fileURLToPath(new URL(`assets-src/${fileName}`, root))
const resolveOutputPath = fileName => fileURLToPath(new URL(`server/assets/site/${fileName}`, root))

const WIDTH = 1200
const HEIGHT = 630
const TAGLINES = {
  es: { title: ['Pide, reserva', 'y comparte regalos'], lead: ['Listas de deseos privadas para tu grupo,', 'sin arruinar la sorpresa.'], badge: 'Lista de regalos' },
  en: { title: ['Ask for, claim', 'and share gifts'], lead: ['Private wish lists for your group,', 'without spoiling the surprise.'], badge: 'Gift wish list' },
}

const escapeMarkup = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function drawTextLines(lines, { left, top, size, lineHeight, weight, color, family }) {
  return lines.map((line, index) => `<text x="${left}" y="${top + index * lineHeight}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${color}">${escapeMarkup(line)}</text>`).join('')
}

function buildOverlay(tagline) {
  const titleFamily = 'Poppins, Montserrat, DejaVu Sans, sans-serif'
  const bodyFamily = 'DM Sans, Inter, DejaVu Sans, sans-serif'
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
  <defs>
    <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#07131f" stop-opacity=".92"/><stop offset=".55" stop-color="#07131f" stop-opacity=".62"/>
      <stop offset="1" stop-color="#07131f" stop-opacity=".15"/>
    </linearGradient>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#shade)"/>
  <rect x="72" y="92" width="${Math.round(tagline.badge.length * 12.5) + 58}" height="46" rx="23" fill="#f0c050"/>
  ${drawTextLines([tagline.badge], { left: 100, top: 124, size: 24, lineHeight: 0, weight: 700, color: '#16241d', family: bodyFamily })}
  ${drawTextLines(tagline.title, { left: 72, top: 250, size: 70, lineHeight: 84, weight: 800, color: '#ffffff', family: titleFamily })}
  ${drawTextLines(tagline.lead, { left: 72, top: 440, size: 32, lineHeight: 44, weight: 500, color: '#ffe3c2', family: bodyFamily })}
  <rect x="${WIDTH - 372}" y="157" width="316" height="316" rx="80" fill="#ffffff" fill-opacity=".16" stroke="#ffffff" stroke-opacity=".45" stroke-width="3"/>
</svg>`)
}

const hero = await readFile(resolveSourcePath('christmas-hero.jpg'))
const icon = await sharp(resolveOutputPath('icon-512.png')).resize(256, 256).png().toBuffer()
for (const [language, tagline] of Object.entries(TAGLINES)) {
  const output = resolveOutputPath(`og-${language}.jpg`)
  await sharp(hero).resize(WIDTH, HEIGHT, { fit: 'cover', position: 'right' })
    .composite([{ input: buildOverlay(tagline) }, { input: icon, top: 187, left: WIDTH - 342 }])
    .jpeg({ quality: 82, mozjpeg: true }).toFile(output)
  console.log(`og-${language}.jpg`)
}
