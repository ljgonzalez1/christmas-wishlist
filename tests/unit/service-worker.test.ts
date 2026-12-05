import { Script } from 'node:vm'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fillServiceWorkerTemplate } from '../../server/modules/site-files/service-worker-template'

const TEMPLATE = readFileSync('server/assets/sw-template.txt', 'utf8')

describe('service worker template', () => {
  const body = fillServiceWorkerTemplate(TEMPLATE, {
    deployment: JSON.stringify('0123456789abcdef'), precache: JSON.stringify([{ url: '/_nuxt/app.js', md5: 'x' }]), addresses: JSON.stringify({ api: ['/api/v1'], assets: ['/cdn/assets/'], photos: ['/cdn/profiles/', '/cdn/gifts/'], icon: '/cdn/assets/icon-192.png', badge: '/cdn/assets/icon-48.png' }),
  })

  it('fills every placeholder and leaves none behind (v12 shipped a worker that failed to start)', () => {
    expect(body).not.toBeNull()
    expect(body).not.toMatch(/__LN_[A-Z_]+__/)
  })

  it('is valid JavaScript', () => {
    // Compiled, never run: the worker's globals (self, caches) are not touched
    expect(() => new Script(body!, { filename: 'sw.js' })).not.toThrow()
  })

  it('refuses a template where a placeholder is missing or repeated', () => {
    expect(fillServiceWorkerTemplate(TEMPLATE.replace('__LN_PRECACHE__', '[]'), { deployment: '""', precache: '[]', addresses: '{"api":[],"assets":[],"photos":[],"icon":"","badge":""}' })).toBeNull()
    expect(fillServiceWorkerTemplate(`${TEMPLATE}\n// __LN_PRECACHE__`, { deployment: '""', precache: '[]', addresses: '{"api":[],"assets":[],"photos":[],"icon":"","badge":""}' })).toBeNull()
  })
})
