import { readFileSync } from 'node:fs'
import { createContext, Script } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { fillServiceWorkerTemplate } from '../../server/modules/site-files/service-worker-template'

/**
 * The worker run for real in a sandbox with an in-memory Cache API: its housekeeping keeps every cache within its
 * limits, a refused write never breaks an answer, and the admin's copies of the log are never intercepted.
 */
const ORIGIN = 'https://lista.test'
const DEPLOYMENT = '0123456789abcdef'
const PREFIX = `ln-${DEPLOYMENT.slice(0, 8)}-`
const DAY_MS = 86_400_000

type Handler = (event: Record<string, unknown>) => void

function readKey(request: unknown): string {
  const raw = typeof request === 'string' ? request : (request as Request).url
  return new URL(raw, ORIGIN).href
}

class MemoryCache {
  readonly entries = new Map<string, Response>()
  isFull = false

  async match(request: unknown): Promise<Response | undefined> {
    return this.entries.get(readKey(request))?.clone()
  }

  async put(request: unknown, response: Response): Promise<void> {
    if (this.isFull) throw new DOMException('quota', 'QuotaExceededError')
    this.entries.delete(readKey(request))
    this.entries.set(readKey(request), response)
  }

  async delete(request: unknown): Promise<boolean> {
    return this.entries.delete(readKey(request))
  }

  // The Cache API's own name (a property, so the worker finds it where a real cache has it)
  readonly keys = async (): Promise<Request[]> => [...this.entries.keys()].map(url => new Request(url))
}

function createWorker(options: { fetch: (input: unknown) => Promise<Response>, usage?: number, quota?: number }) {
  const caches = new Map<string, MemoryCache>()
  const handlers = new Map<string, Handler>()
  const storage = {
    open: async (name: string) => caches.get(name) ?? caches.set(name, new MemoryCache()).get(name)!,
    has: async (name: string) => caches.has(name),
    keys: async () => [...caches.keys()],
    delete: async (name: string) => caches.delete(name),
  }
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
    skipWaiting: async () => undefined,
    clients: { claim: async () => undefined, matchAll: async () => [] },
    navigator: { storage: { estimate: async () => ({ usage: options.usage ?? 1000, quota: options.quota ?? 10_000_000_000 }) } },
    registration: {},
  }
  const body = fillServiceWorkerTemplate(readFileSync('server/assets/sw-template.txt', 'utf8'), {
    deployment: JSON.stringify(DEPLOYMENT), precache: '[]', addresses: JSON.stringify({ api: ['/api/v1'], assets: ['/cdn/assets/'], photos: ['/cdn/profiles/', '/cdn/gifts/'], icon: '/cdn/assets/icon-192.png', badge: '/cdn/assets/icon-48.png' }),
  })!
  const context = createContext({ self, caches: storage, fetch: options.fetch, Response, Request, Headers, URL, Blob, DOMException, setTimeout, clearTimeout, atob, console })
  new Script(body).runInContext(context)

  async function dispatch(type: string, extra: Record<string, unknown> = {}): Promise<{ responded: Promise<Response> | null }> {
    const pending: Promise<unknown>[] = []
    let responded: Promise<Response> | null = null
    handlers.get(type)!({ ...extra, waitUntil: (promise: Promise<unknown>) => pending.push(promise), respondWith: (promise: Promise<Response>) => (responded = promise) })
    await Promise.all(pending)
    return { responded }
  }

  return { caches, storage, dispatch }
}

function buildStampedPhoto(ageMs: number): Response {
  return new Response('webp', { headers: { 'content-type': 'image/webp', 'x-ln-saved-at': new Date(Date.now() - ageMs).toISOString() } })
}

const answerWithoutNetwork = async (): Promise<Response> => new Response('{}', { headers: { 'content-type': 'application/json' } })

describe('service worker housekeeping', () => {
  it('keeps every photo (the app works offline) and drops only copies older than their age limit', async () => {
    const worker = createWorker({ fetch: answerWithoutNetwork })
    const photos = await worker.storage.open('ln-media')
    for (let index = 0; index < 5; index++) await photos.put(`/cdn/gifts/owner/old${index}.webp`, buildStampedPhoto(400 * DAY_MS))
    for (let index = 0; index < 450; index++) await photos.put(`/cdn/gifts/owner/photo${index}.webp`, buildStampedPhoto(DAY_MS))
    await worker.dispatch('activate')
    expect(photos.entries.size).toBe(450)
    expect([...photos.entries.keys()].some(url => url.includes('/old'))).toBe(false)
    expect(photos.entries.has(`${ORIGIN}/cdn/gifts/owner/photo449.webp`)).toBe(true)
  })

  it('cuts the private caches to a third when the site uses too much of the device', async () => {
    const worker = createWorker({ fetch: answerWithoutNetwork, usage: 900_000_000, quota: 1_000_000_000 })
    const api = await worker.storage.open(`${PREFIX}api`)
    for (let index = 0; index < 600; index++) await api.put(`/api/v1/gifts?page=${index}`, buildStampedPhoto(0))
    await worker.dispatch('activate')
    expect(api.entries.size).toBe(200)
  })

  it('a write the browser refuses (full quota) never breaks the page that was asked for', async () => {
    const buildPage = () => new Response('<html>ok</html>', { status: 200, headers: { 'content-type': 'text/html', 'x-deployment-id': DEPLOYMENT } })
    const worker = createWorker({ fetch: async () => buildPage() })
    const pages = await worker.storage.open(`${PREFIX}pages`)
    pages.isFull = true
    // A navigation (Node's Request cannot be built with mode "navigate")
    const request = { method: 'GET', url: `${ORIGIN}/explore`, mode: 'navigate', headers: new Headers({ accept: 'text/html' }) }
    const { responded } = await worker.dispatch('fetch', { request })
    const response = await responded!
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('<html>ok</html>')
  })

  it('never keeps or intercepts the admin\'s copies of the log', async () => {
    const worker = createWorker({ fetch: answerWithoutNetwork })
    const { responded } = await worker.dispatch('fetch', { request: new Request(`${ORIGIN}/cdn/app/_logs/3f2b8c1e-9a4d-4c7b-8e21-5d6f7a8b9c0d.log`) })
    expect(responded).toBeNull()
  })
})
