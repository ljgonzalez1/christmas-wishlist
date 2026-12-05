import { afterEach, describe, expect, it, vi } from 'vitest'
import { chooseBrandName } from '../../server/modules/card-art/brand/brand-name'
import { isCaptchaWall } from '../../server/modules/card-art/brand/captcha-detection'
import { findLogo } from '../../server/modules/card-art/brand/logo-candidates'
import { readPageSources } from '../../server/modules/card-art/brand/page-sources'
import { isPublicAddress } from '../../server/modules/card-art/brand/public-address'
import { BlockedFetchError, fetchPublicResource, type FetchedResource } from '../../server/modules/card-art/brand/safe-fetch'
import { collectSiteColors } from '../../server/modules/card-art/brand/site-colors'
import { sanitizeSvg } from '../../server/modules/card-art/brand/svg-sanitizer'

const LIMITS = { maxBytes: 100_000, timeoutMs: 2000, accept: 'text/html' }

function buildPage(html: string, status = 200): FetchedResource {
  return { url: 'https://www.tienda.cl/', status, contentType: 'text/html', body: Buffer.from(html) }
}

describe('visiting only public sites', () => {
  it('refuses private, loopback, link-local and mapped addresses', () => {
    for (const address of ['127.0.0.1', '10.1.2.3', '172.16.0.9', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1']) {
      expect(isPublicAddress(address), address).toBe(false)
    }
    for (const address of ['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111']) expect(isPublicAddress(address), address).toBe(true)
  })

  it('never connects to the server itself, other ports or other schemes', async () => {
    for (const link of ['http://127.0.0.1:3000/', 'http://localhost/', 'http://[::1]/', 'https://example.com:8443/', 'ftp://example.com/', 'file:///etc/passwd', 'http://user:pass@example.com/']) {
      await expect(fetchPublicResource(link, LIMITS), link).rejects.toBeInstanceOf(BlockedFetchError)
    }
  })
})

describe('captcha walls', () => {
  it('recognises challenge pages and leaves normal pages alone', () => {
    expect(isCaptchaWall(buildPage('<html><head><title>Just a moment...</title></head><body></body></html>', 503))).toBe(true)
    expect(isCaptchaWall(buildPage('<html><body><div class="g-recaptcha" data-sitekey="x"></div></body></html>'))).toBe(true)
    expect(isCaptchaWall(buildPage('<html><body><script src="https://ct.captcha-delivery.com/c.js"></script></body></html>', 403))).toBe(true)
    const shop = `<html><head><title>Tienda</title></head><body>${'<p>Producto con descripción larga.</p>'.repeat(80)}<form><div class="g-recaptcha"></div></form></body></html>`
    expect(isCaptchaWall(buildPage(shop))).toBe(false)
  })
})

describe('what a page says about its company', () => {
  const html = `<!doctype html><html><head>
    <title>Inicio | Tienda Feliz</title>
    <meta property="og:site_name" content="Tienda Feliz">
    <meta name="theme-color" content="#d81b60">
    <link rel="manifest" href="/manifest.webmanifest">
    <link rel="icon" href="/favicon-32.png" sizes="32x32"><link rel="icon" href="/icon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="/css/app.css">
    <script type="application/ld+json">{"@type":"Organization","name":"Tienda Feliz SpA","logo":"https://cdn.tienda.cl/logo.png"}</script>
    <style>:root{--brand-primary:#d81b60}</style>
  </head><body><header><a class="site-logo" href="/"><img src="/img/logo.svg" alt="Tienda Feliz"></a></header></body></html>`

  it('reads names, logos, icons, manifest, stylesheets and declared colors', () => {
    const sources = readPageSources(html, 'https://www.tienda.cl/inicio')
    expect(sources.names).toContain('Tienda Feliz')
    expect(sources.logos).toContain('https://cdn.tienda.cl/logo.png')
    expect(sources.logos).toContain('https://www.tienda.cl/img/logo.svg')
    expect(sources.icons[0]).toBe('https://www.tienda.cl/icon.svg')
    expect(sources.manifestUrl).toBe('https://www.tienda.cl/manifest.webmanifest')
    expect(sources.stylesheets).toEqual(['https://www.tienda.cl/css/app.css'])
    expect(sources.declaredColors).toContain('#d81b60')
  })

  it('names the company without domain endings, and only takes a title that matches the site', () => {
    expect(chooseBrandName(['Falabella.com'], null, 'https://www.falabella.com/')).toBe('Falabella')
    expect(chooseBrandName([], 'Inicio | Paris', 'https://www.paris.cl/')).toBe('Paris')
    expect(chooseBrandName([], 'Ofertas de la semana', 'https://www.lider.cl/')).not.toBe('Ofertas de la semana')
  })

  it('keeps the brand colors and drops neutral ones', () => {
    const colors = collectSiteColors(['#ffffff', '#d81b60'], [':root{--brand-color:#1565c0} body{color:#222;background:#fafafa} .btn{background:#d81b60}'])
    expect(colors[0]).toBe('#d81b60')
    expect(colors).toContain('#1565c0')
    expect(colors).not.toContain('#ffffff')
    expect(colors.length).toBeLessThanOrEqual(4)
  })
})

describe('logos taken from a site', () => {
  it('strips anything active from an SVG', () => {
    const safe = sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><image href="https://evil.example/x.png"/><foreignObject><p>x</p></foreignObject><style>@import url(https://evil.example/a.css);</style><rect width="10" height="10"/></svg>')
    expect(safe).not.toBeNull()
    expect(safe).not.toMatch(/onload|<script|foreignObject|evil\.example|@import/)
    expect(safe).toContain('<rect')
  })

  it('takes an inline SVG logo with its own color, and skips an empty one', async () => {
    const svgLogo = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M1 1h8v8H1z" fill="#2e7d32"/></svg>'
    expect(await findLogo([{ svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' }])).toBeNull()
    const found = await findLogo([{ svg: svgLogo }])
    // Its own color, give or take the rounding of the antialiased edges
    const readChannels = (hex: string): number[] => [1, 3, 5].map(start => Number.parseInt(hex.slice(start, start + 2), 16))
    const difference = readChannels(found!.averageColor).map((value, index) => Math.abs(value - readChannels('#2e7d32')[index]!))
    expect(Math.max(...difference)).toBeLessThanOrEqual(3)
  })

  afterEach(() => vi.restoreAllMocks())
})

describe('company names taken from a title', () => {
  it('keeps only the words that name the site', () => {
    expect(chooseBrandName([], 'Netflix: Ve series online, ve películas online', 'https://www.netflix.com/')).toBe('Netflix')
    expect(chooseBrandName([], 'Amazon.com en español. Gasta menos.', 'https://www.amazon.com/')).toBe('Amazon')
    expect(chooseBrandName([], 'Lider.cl - Compra Online al precio de Líder', 'https://www.lider.cl/')).toBe('Lider')
    expect(chooseBrandName(['Walmart'], 'Lider.cl - Compra Online', 'https://www.lider.cl/')).toBe('Lider')
    expect(chooseBrandName(['Mercado Libre'], 'Mercado Libre Chile - Envíos', 'https://www.mercadolibre.cl/')).toBe('Mercado Libre')
  })
})
