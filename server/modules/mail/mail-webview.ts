/**
 * The optional "can't see this e-mail? open it in your browser" line. Templates render it between markers; the
 * sender fills in the link (when a web-view address is configured) or removes the whole block.
 */
export const WEBVIEW_HTML_START = '<!--webview-->'
export const WEBVIEW_HTML_END = '<!--/webview-->'
export const WEBVIEW_TEXT_START = '[[webview]]'
export const WEBVIEW_TEXT_END = '[[/webview]]'
export const WEBVIEW_URL_PLACEHOLDER = '__LISTA_WEBVIEW_URL__'

function escapePattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const HTML_BLOCK_PATTERN = new RegExp(`${escapePattern(WEBVIEW_HTML_START)}[\\s\\S]*?${escapePattern(WEBVIEW_HTML_END)}`, 'g')
const TEXT_BLOCK_PATTERN = new RegExp(`${escapePattern(WEBVIEW_TEXT_START)}[\\s\\S]*?${escapePattern(WEBVIEW_TEXT_END)}\\n?`, 'g')

export function removeHtmlWebView(html: string): string {
  return html.replace(HTML_BLOCK_PATTERN, '')
}

export function removeTextWebView(text: string): string {
  return text.replace(TEXT_BLOCK_PATTERN, '')
}

export function fillHtmlWebView(html: string, url: string): string {
  return html.replace(WEBVIEW_HTML_START, '').replace(WEBVIEW_HTML_END, '').split(WEBVIEW_URL_PLACEHOLDER).join(url.replace(/&/g, '&amp;'))
}

export function fillTextWebView(text: string, url: string): string {
  return text.replace(WEBVIEW_TEXT_START, '').replace(WEBVIEW_TEXT_END, '\n').split(WEBVIEW_URL_PLACEHOLDER).join(url)
}
