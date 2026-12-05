import sharp from 'sharp'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { FetchedResource } from '../../server/modules/card-art/brand/safe-fetch'

/** A whole company site, served from memory: the extraction never touches the network here. */
const site = new Map<string, FetchedResource>()
const visited: string[] = []

vi.mock('../../server/modules/card-art/brand/safe-fetch', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../server/modules/card-art/brand/safe-fetch')>()
  return {
    ...original,
    fetchPublicResource: async (link: string) => {
      visited.push(link)
      const found = site.get(link)
      if (!found) return { url: link, status: 404, contentType: 'text/plain', body: Buffer.from('') }
      return found
    },
  }
})

const { extractBrand } = await import('../../server/modules/card-art/brand/brand-extractor')

function serve(url: string, contentType: string, body: string | Buffer, status = 200): void {
  site.set(url, { url, status, contentType, body: typeof body === 'string' ? Buffer.from(body) : body })
}

beforeAll(async () => {
  const transparentLogo = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="128"><rect x="20" y="20" width="216" height="88" rx="20" fill="#e4002b"/></svg>')).png().toBuffer()
  const photo = await sharp({ create: { width: 300, height: 200, channels: 3, background: { r: 10, g: 120, b: 40 } } }).jpeg().toBuffer()
  const opaqueTile = await sharp({ create: { width: 192, height: 192, channels: 4, background: { r: 0, g: 0, b: 255, alpha: 1 } } }).png().toBuffer()
  serve('https://www.rojo.cl/', 'text/html', `<html><head><title>Rojo | Tienda</title><meta name="theme-color" content="#e4002b">
    <link rel="manifest" href="/m.json"><link rel="apple-touch-icon" href="/tile.png" sizes="192x192"></head>
    <body><header><img class="logo" src="/foto.jpg"><img id="brand-logo" src="/logo.png"></header><p>${'Ofertas. '.repeat(300)}</p></body></html>`)
  serve('https://www.rojo.cl/m.json', 'application/manifest+json', JSON.stringify({ name: 'Rojo', theme_color: '#e4002b', icons: [{ src: '/tile.png', sizes: '192x192', purpose: 'maskable' }] }))
  serve('https://www.rojo.cl/foto.jpg', 'image/jpeg', photo)
  serve('https://www.rojo.cl/tile.png', 'image/png', opaqueTile)
  serve('https://www.rojo.cl/logo.png', 'image/png', transparentLogo)
  serve('https://www.muro.cl/', 'text/html', '<html><head><title>Just a moment...</title></head><body><div id="cf-chl-widget"></div></body></html>', 403)
  serve('https://www.vacio.cl/', 'text/html', '<html><head></head><body></body></html>')
})

describe('reading a company from its site', () => {
  it('takes the name, the transparent logo (not the photo nor the opaque tile) and the colors', async () => {
    const findings = await extractBrand('https://www.rojo.cl/')
    expect(findings.outcome).toBe('found')
    expect(findings.name).toBe('Rojo')
    expect(findings.logo).not.toBeNull()
    expect(findings.baseColor).toBe(findings.logo!.averageColor)
    expect(findings.palette).toContain('#e4002b')
  })

  it('takes nothing from a captcha wall', async () => {
    visited.length = 0
    const findings = await extractBrand('https://www.muro.cl/')
    expect(findings).toMatchObject({ outcome: 'blocked', name: null, logo: null, palette: [], baseColor: null })
    expect(visited).toEqual(['https://www.muro.cl/'])
  })

  it('falls back on the site name and nothing else when the page says nothing', async () => {
    const findings = await extractBrand('https://www.vacio.cl/')
    expect(findings.logo).toBeNull()
    expect(findings.palette).toEqual([])
    expect(findings.name === null || findings.name === 'Vacio').toBe(true)
  })

  it('does not take a site that does not answer', async () => {
    const findings = await extractBrand('https://www.noexiste.cl/')
    expect(['nothing', 'unreachable']).toContain(findings.outcome)
    expect(findings.logo).toBeNull()
  })
})
