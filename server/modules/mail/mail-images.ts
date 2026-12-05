import type { MailIcon } from './mail-content'
import { escapeHtml } from './mail-escaping'
import { buildSiteAssetUrl } from './mail-html-blocks'
import { MAIL_FONT_STACK } from './mail-styles'

/**
 * E-mail pictures that still look right when the client blocks or loses them: each one sits on a coloured cell of
 * its own size and carries a styled alt text (a symbol or the site name), so a blocked image reads as a badge, not
 * as a broken frame. At delivery the same pictures travel embedded in the message (see mail-inline-images.ts).
 */
interface IconLook {
  background: string
  symbol: string
}

const ICON_LOOKS: Record<MailIcon, IconLook> = {
  gift: { background: '#d2283f', symbol: '🎁' }, mail: { background: '#d2283f', symbol: '✉' }, lock: { background: '#d2283f', symbol: '🔒' },
  key: { background: '#d2283f', symbol: '🔑' }, bell: { background: '#d2283f', symbol: '🔔' }, split: { background: '#d2283f', symbol: '🎁' },
  check: { background: '#157a47', symbol: '✔' }, cross: { background: '#6b6457', symbol: '✖' }, star: { background: '#c9971a', symbol: '★' },
  snow: { background: '#d2283f', symbol: '❄' }, coin: { background: '#c9971a', symbol: '¤' },
}
const HEADER_BACKGROUND = '#0f3d2e'

function describeAltStyle(fontSize: number, lineHeight: number, color: string): string {
  return `color:${color};font-family:${MAIL_FONT_STACK};font-size:${fontSize}px;line-height:${lineHeight}px;font-weight:700;text-align:center`
}

export function renderHeaderImage(siteUrl: string, siteName: string): string {
  // 16.13.1: one element per line; the joined text is exactly the e-mail's HTML as before
  return [
    '<tr>',
    `<td bgcolor="${HEADER_BACKGROUND}" style="background:${HEADER_BACKGROUND};border-radius:22px 22px 0 0">`,
    `<a href="${escapeHtml(siteUrl)}" style="text-decoration:none">`,
    `<img src="${escapeHtml(buildSiteAssetUrl('mail-header.jpg'))}"`,
    ` width="600" height="180" alt="🎄 ${escapeHtml(siteName)}"`,
    ` class="hero-img" style="width:100%;max-width:600px;height:auto;border-radius:22px 22px 0 0;display:block;${describeAltStyle(28, 180, '#ffe08a')}">`,
    '</a>',
    '</td>',
    '</tr>',
  ].join('')
}

export function renderIconImage(icon: MailIcon): string {
  const look = ICON_LOOKS[icon]
  // 16.13.1: one element per line; the joined text is exactly the e-mail's HTML as before
  return [
    '<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto">',
    '<tr>',
    `<td width="88" height="88" bgcolor="${look.background}"`,
    ` style="width:88px;height:88px;background:${look.background};border-radius:24px"`,
    ' align="center" valign="middle">',
    `<img src="${escapeHtml(buildSiteAssetUrl(`mail-icon-${icon}.png`))}"`,
    ` width="88" height="88" alt="${look.symbol}"`,
    ` class="icon-img" style="width:88px;height:88px;border-radius:24px;display:block;${describeAltStyle(40, 88, '#ffffff')}">`,
    '</td>',
    '</tr>',
    '</table>',
  ].join('')
}

export function renderDividerImage(): string {
  return `<img src="${escapeHtml(buildSiteAssetUrl('mail-divider.png'))}" width="520" height="28" alt="✦ ✦ ✦ ✦ ✦" class="divider-img" style="width:100%;max-width:520px;height:auto;display:block;margin:6px auto 18px;${describeAltStyle(16, 28, '#d4a017')}">`
}

export function renderFooterImage(): string {
  // 16.13.1: one element per line; the joined text is exactly the e-mail's HTML as before
  return [
    '<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto 8px">',
    '<tr>',
    `<td width="44" height="44" bgcolor="${HEADER_BACKGROUND}"`,
    ` style="width:44px;height:44px;background:${HEADER_BACKGROUND};border-radius:12px"`,
    ' align="center" valign="middle">',
    `<img src="${escapeHtml(buildSiteAssetUrl('mail-footer.png'))}"`,
    ' width="44" height="44" alt="🎁" class="footer-img"',
    ` style="width:44px;height:44px;display:block;border-radius:12px;${describeAltStyle(22, 44, '#ffffff')}">`,
    '</td>',
    '</tr>',
    '</table>',
  ].join('')
}
