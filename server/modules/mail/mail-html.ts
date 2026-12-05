import type { LocaleCode } from '#shared/i18n/locale-codes'
import { getLocaleProfile } from '#shared/i18n/locale-profiles'
import { createTranslator, type Translator } from '#shared/i18n/translate'
import { buildAppLink, findCanonicalOrigin, getSiteText } from '#server/core/config/site-links'
import type { MailContent } from './mail-content'
import { escapeHtml } from './mail-escaping'
import { renderButtons, renderCode, renderDetails, renderFallbackLink, renderNotes, renderParagraph, renderProblems } from './mail-html-blocks'
import { renderDividerImage, renderFooterImage, renderHeaderImage, renderIconImage } from './mail-images'
import { MAIL_FONT_STACK, MAIL_STYLESHEET } from './mail-styles'
import { WEBVIEW_HTML_END, WEBVIEW_HTML_START, WEBVIEW_URL_PLACEHOLDER } from './mail-webview'

function renderWebViewRow(translate: Translator): string {
  return `${WEBVIEW_HTML_START}<tr><td align="center" style="padding:0 10px 12px"><p class="muted" style="margin:0;font-family:${MAIL_FONT_STACK};font-size:12px;line-height:1.5;color:#6b6457"><a href="${WEBVIEW_URL_PLACEHOLDER}" class="lnk" style="color:#c3163a;text-decoration:underline">${escapeHtml(translate('mail.webView'))}</a></p></td></tr>${WEBVIEW_HTML_END}`
}

function renderHeading(content: MailContent, locale: LocaleCode): string {
  return `${renderHeaderImage(buildAppLink('/'), getSiteText(getLocaleProfile(locale).language).name)}
<tr><td class="pad" style="padding:30px 38px 12px" align="center">
  ${renderIconImage(content.icon)}
  <h1 style="margin:18px 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.25;color:#c3163a">${escapeHtml(content.title)}</h1>
</td></tr>`
}

function renderMainText(content: MailContent): string {
  return `<tr><td class="pad" style="padding:6px 38px 8px">
  ${content.greeting ? renderParagraph(content.greeting) : ''}
  ${content.paragraphs.map(renderParagraph).join('')}
  ${renderCode(content)}
  ${renderDetails(content)}
  ${renderProblems(content)}
</td></tr>`
}

function renderSignature(translate: Translator): string {
  return `<tr><td align="center">${renderDividerImage()}</td></tr>
<tr><td class="pad" align="center" style="padding:0 38px 26px">
  <p class="txt" style="margin:0 0 4px;font-size:15px;color:#1d2b24">${escapeHtml(translate('mail.signature'))}</p>
  <p style="margin:8px 0 0"><a href="${escapeHtml(buildAppLink('/'))}" class="lnk" style="color:#c3163a;font-weight:700;font-size:14px;text-decoration:none">${escapeHtml(translate('mail.visit'))} →</a></p>
</td></tr>`
}

function renderFooter(translate: Translator): string {
  const why = translate('mail.footerWhy', { site: new URL(findCanonicalOrigin()).host })
  return `<tr><td class="foot" align="center" style="padding:18px 30px 22px;background:#f8f3e9;border-radius:0 0 22px 22px;font-size:12px;line-height:1.6;color:#6b6457">
  ${renderFooterImage()}
  ${escapeHtml(why)}<br>${escapeHtml(translate('mail.automatic'))} ${escapeHtml(translate('mail.ignore'))}
</td></tr>`
}

/** The HTML e-mail, light theme only: inline styles plus a stylesheet (small screens) for the clients that support it. */
export function renderMailHtml(locale: LocaleCode, content: MailContent): string {
  const translate = createTranslator(locale)
  return `<!doctype html>
<html lang="${getLocaleProfile(locale).bcp47}" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>${escapeHtml(content.title)}</title>
<style>${MAIL_STYLESHEET}</style>
</head>
<body class="bg" style="margin:0;padding:0;background:#f3efe6">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(content.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="bg" style="background:#f3efe6;padding:24px 10px">
${renderWebViewRow(translate)}
<tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" class="wrap card" style="width:600px;max-width:600px;background:#fffdf8;border-radius:22px;font-family:${MAIL_FONT_STACK}">
${renderHeading(content, locale)}
${renderMainText(content)}
${renderButtons(content)}
${renderFallbackLink(content, translate('mail.buttonFallback'))}
${renderNotes(content, translate('mail.secret'))}
${renderSignature(translate)}
${renderFooter(translate)}
</table>
</td></tr>
</table>
</body>
</html>`
}
