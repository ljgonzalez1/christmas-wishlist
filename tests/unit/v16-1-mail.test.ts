import { describe, expect, it } from 'vitest'
import { findPreferredOrigin, isPublicOrigin } from '../../shared/network/origins'
import { DEFAULT_MAIL_SETTINGS } from '../../server/modules/mail/mail-settings'
import { resolveWebViewBase } from '../../server/modules/mail/mail-settings-service'
import { buildAddressRecipient } from '../../server/modules/mail/mail-recipients'
import { buildTestMail } from '../../server/modules/mail/messages/system-mails'
import { fillHtmlWebView, WEBVIEW_URL_PLACEHOLDER } from '../../server/modules/mail/mail-webview'

describe('the address e-mail links use', () => {
  it('only a domain name the world can open counts as public', () => {
    for (const origin of ['https://regalos.familita.cl', 'http://lista.example.com', 'https://lista.example.com:8443']) expect(isPublicOrigin(origin)).toBe(true)
    for (const origin of ['http://localhost', 'http://localhost:3000', 'http://127.0.0.1:3000', 'http://10.0.18.20', 'http://[::1]:3000',
      'http://app', 'http://lista.local', 'http://nas.lan', 'http://app.internal', 'https://*.example.com', '*', 'http://10.0.18.0/24']) {
      expect(isPublicOrigin(origin)).toBe(false)
    }
  })

  it('links prefer the first public address (https first), never a local one listed before it', () => {
    expect(findPreferredOrigin(['http://localhost:3000', 'https://regalos.familita.cl', '*'])).toBe('https://regalos.familita.cl')
    expect(findPreferredOrigin(['http://regalos.familita.cl', 'https://regalos.familita.cl'])).toBe('https://regalos.familita.cl')
    expect(findPreferredOrigin(['http://10.0.18.20:3000', 'http://localhost:3000'])).toBe('http://10.0.18.20:3000')
    expect(findPreferredOrigin(['*', 'https://*.familita.cl'])).toBeNull()
  })
})

describe('the "open in the browser" link', () => {
  it('is on by default and points to the site unless a public address was chosen for it', () => {
    expect(DEFAULT_MAIL_SETTINGS.webViewEnabled).toBe(true)
    // No setup here: the site's address is the local fallback
    expect(resolveWebViewBase({ ...DEFAULT_MAIL_SETTINGS })).toBe('http://localhost')
    expect(resolveWebViewBase({ ...DEFAULT_MAIL_SETTINGS, webViewBaseUrl: 'https://copias.example.com/' })).toBe('https://copias.example.com')
    expect(resolveWebViewBase({ ...DEFAULT_MAIL_SETTINGS, webViewEnabled: false, webViewBaseUrl: 'https://copias.example.com' })).toBe('')
  })

  it('the test e-mail carries the link block (filled in when it is sent)', () => {
    const mail = buildTestMail(buildAddressRecipient('admin@example.com', 'Admin', 'es-CL'))
    expect(mail.html).toContain(WEBVIEW_URL_PLACEHOLDER)
    const filled = fillHtmlWebView(mail.html, 'https://regalos.familita.cl/mail/abc')
    expect(filled).toContain('href="https://regalos.familita.cl/mail/abc"')
    expect(filled).toMatch(/Ábrelo en tu navegador|Open it in your browser/)
  })
})

describe('the e-mail theme', () => {
  it('is light only: no dark variant, declared light to the clients', () => {
    const { html } = buildTestMail(buildAddressRecipient('admin@example.com', 'Admin', 'es-CL'))
    expect(html).not.toContain('prefers-color-scheme')
    expect(html).toContain('<meta name="color-scheme" content="light only">')
    expect(html).toContain('color-scheme:light only')
    expect(html).toContain('background:#fffdf8')
  })
})
