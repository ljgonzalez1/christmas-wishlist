import { describe, expect, it } from 'vitest'
import { cleanRequestPayload, PayloadRejectedError } from '../../shared/text/payload-sanitizer'
import { sanitizeDeep } from '../../shared/text/deep-sanitize'
import { isSafeImageSource } from '../../shared/text/url'
import { cleanJsonDocument, guardQueries } from '../../server/core/database/parameter-guard'
import { ApiError } from '../../app/services/api/api-error'
import { createApiClient, type RawRequestOptions } from '../../app/services/api/api-client'
import { convertToApiError } from '../../app/services/api/fetch-failure'
import { cleanTypedInput } from '../../app/utils/live-input-cleaning'

const HIDDEN = 'Ana\u202E\u200B\u0007'

function captureError(action: () => unknown): unknown {
  try {
    action()
    return null
  }
  catch (error) {
    return error
  }
}

describe('request payloads (browser before sending, API on arrival)', () => {
  it('removes hidden characters, keeps secrets exact and drops prototype keys', () => {
    const cleaned = cleanRequestPayload({ name: HIDDEN, password: ' p\u200Bss ', nested: { secretKey: 'x\u202E', notes: ['a\u0000b'] }, ['__proto__']: { admin: true } })
    expect(cleaned).toEqual({ name: 'Ana', password: ' p\u200Bss ', nested: { secretKey: 'x\u202E', notes: ['ab'] } })
    expect(Object.prototype.hasOwnProperty.call(cleaned, '__proto__')).toBe(false)
  })

  it('refuses structures that are too deep or too big', () => {
    let deep: unknown = 'x'
    for (let level = 0; level < 20; level++) deep = { level: deep }
    expect(captureError(() => cleanRequestPayload(deep)) instanceof PayloadRejectedError).toBe(true)
    expect(captureError(() => cleanRequestPayload({ list: Array.from({ length: 6000 }, () => 1) })) instanceof PayloadRejectedError).toBe(true)
  })

  it('the browser cleans what it sends and explains a refused payload', async () => {
    const calls: RawRequestOptions[] = []
    const client = createApiClient({
      fetcher: async <TResponse>(_url: string, options: RawRequestOptions): Promise<TResponse> => {
        calls.push(options)
        return {} as TResponse
      },
      buildHeaders: () => ({}),
      listBases: () => ['/api/v1'],
      describeFailure: failure => convertToApiError(failure, { offline: 'offline', fileTooLarge: 'big', rejectedPayload: 'rejected', unexpected: 'oops' }),
      reportFailure: () => undefined,
    })
    await client.post('/gifts', { name: HIDDEN, password: 'a\u200B' })
    expect(calls[0]!.body).toEqual({ name: 'Ana', password: 'a\u200B' })
    let deep: unknown = 'x'
    for (let level = 0; level < 20; level++) deep = { level: deep }
    const failure = await client.post('/gifts', deep).then(() => null, (error: unknown) => error)
    expect(failure instanceof ApiError).toBe(true)
    expect((failure as ApiError).message).toBe('rejected')
    expect(calls).toHaveLength(1)
  })
})

describe('responses (server before sending, browser on arrival)', () => {
  it('cleans data objects and leaves dates and buffers alone', () => {
    const date = new Date('2026-12-25T00:00:00Z')
    const cleaned = sanitizeDeep({ name: '<b>Ana</b>\u202E', when: date, photoUrl: 'javascript:alert(1)', avatarUrl: '/cdn/abc/x.webp?t=1' })
    expect(cleaned).toEqual({ name: 'bAna/b', when: date, photoUrl: null, avatarUrl: '/cdn/abc/x.webp?t=1' })
  })

  it('only loads pictures from safe places', () => {
    expect(isSafeImageSource('/cdn/abc/photo.webp?t=abc&e=1')).toBe(true)
    expect(isSafeImageSource('https://cdn.dominio1.com/abc/photo.webp')).toBe(true)
    expect(isSafeImageSource('blob:https://app.bonito.com/5f1c')).toBe(true)
    expect(isSafeImageSource('javascript:alert(1)')).toBe(false)
    expect(isSafeImageSource('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false)
    expect(isSafeImageSource('//evil.example/x.png')).toBe(false)
  })
})

describe('database requests', () => {
  interface FakeQuery { strings: readonly string[], values: unknown[] }

  function createFakeDriver(recorded: FakeQuery[]) {
    const runQuery = (strings: TemplateStringsArray | Record<string, unknown>, ...values: unknown[]): FakeQuery => {
      const query = { strings: Array.isArray(strings) ? [...strings] : [], values: Array.isArray(strings) ? values : [strings] }
      recorded.push(query)
      return query
    }
    return Object.assign(runQuery, {
      json: (document: unknown) => ({ json: document }),
      begin: async (callback: (transaction: typeof runQuery) => Promise<unknown>) => await callback(runQuery),
    })
  }

  it('cleans every bound value, in transactions too, but never the statement', async () => {
    const recorded: FakeQuery[] = []
    const sql = guardQueries(createFakeDriver(recorded))
    void sql`SELECT ${HIDDEN}, ${['a\u200B', 1]}, ${42}`
    await sql.begin(async (transaction) => {
      void transaction`UPDATE x SET y = ${'b\uFEFF'}`
      return null
    })
    sql({ name: HIDDEN, count: 3 })
    expect(recorded[0]!.values).toEqual(['Ana', ['a', 1], 42])
    expect(recorded[1]!.values).toEqual(['b'])
    expect(recorded[2]!.values).toEqual([{ name: 'Ana', count: 3 }])
    expect(sql.json({ note: HIDDEN, list: [{ text: 'c\u200D' }] })).toEqual({ json: { note: 'Ana', list: [{ text: 'c' }] } })
    expect(cleanJsonDocument(7)).toBe(7)
  })
})

describe('live cleaning while typing', () => {
  it('removes what the server would remove and keeps the caret after the same character', () => {
    const typed = 'An\u200Ba<b>'
    expect(cleanTypedInput(typed, 3)).toEqual({ value: 'Anab', caret: 2, hasChanged: true })
    expect(cleanTypedInput('Ana', 3)).toEqual({ value: 'Ana', caret: 3, hasChanged: false })
    expect(cleanTypedInput('x\u202E', null)).toEqual({ value: 'x', caret: null, hasChanged: true })
  })
})
