import { describe, expect, it } from 'vitest'
import { ApiError } from '../../app/services/api/api-error'
import { createApiClient, type RawFetcher, type RawRequestOptions } from '../../app/services/api/api-client'

interface RecordedCall {
  url: string
  options: RawRequestOptions
}

class FetchFailure extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`)
  }
}

/** A fetcher that fails with the given statuses first, then answers { ok: true }. */
function createScriptedFetcher(failureStatuses: number[], calls: RecordedCall[]): RawFetcher {
  const pending = [...failureStatuses]
  return async <TResponse>(url: string, options: RawRequestOptions): Promise<TResponse> => {
    calls.push({ url, options })
    const status = pending.shift()
    if (status !== undefined) throw new FetchFailure(status)
    return { ok: true, text: '<b>hi</b>\u0000' } as TResponse
  }
}

function createClient(failureStatuses: number[], calls: RecordedCall[], reported: ApiError[] = [], bases = ['/api/v1']) {
  return createApiClient({
    fetcher: createScriptedFetcher(failureStatuses, calls),
    buildHeaders: () => ({ 'x-requested-with': 'lista-navidena' }),
    listBases: () => bases,
    describeFailure: failure => new ApiError({ status: failure instanceof FetchFailure ? failure.status : 0, code: null, message: 'failed', fieldErrors: {}, details: {} }),
    reportFailure: error => reported.push(error),
    // F.I.R.S.T.: the retries are checked without waiting for real (16.13.1)
    waitBeforeRetry: async () => {},
  })
}

describe('API client', () => {
  it('moves to the next API address when one cannot be reached, and keeps using the one that answered', async () => {
    const calls: RecordedCall[] = []
    const client = createClient([0], calls, [], ['https://api-a.example.com/api/v1', 'https://api-b.example.com/api/v1'])
    await client.get('/settings')
    await client.get('/settings')
    expect(calls.map(call => call.url)).toEqual([
      'https://api-a.example.com/api/v1/settings', 'https://api-b.example.com/api/v1/settings', 'https://api-b.example.com/api/v1/settings',
    ])
    expect(calls[0]!.options.credentials).toBe('include')
  })

  it('goes back to the first address (priority order) once its rest after a failure is over', async () => {
    const calls: RecordedCall[] = []
    let clock = 1_000_000
    const client = createApiClient({
      fetcher: createScriptedFetcher([0], calls),
      buildHeaders: () => ({}),
      listBases: () => ['https://first.example.com/v17', 'https://second.example.com/v17'],
      describeFailure: failure => new ApiError({ status: failure instanceof FetchFailure ? failure.status : 0, code: null, message: 'failed', fieldErrors: {}, details: {} }),
      reportFailure: () => undefined,
    }, () => clock)
    await client.get('/settings')
    await client.get('/settings')
    clock += 31_000
    await client.get('/settings')
    expect(calls.map(call => new URL(call.url).host)).toEqual(['first.example.com', 'second.example.com', 'second.example.com', 'first.example.com'])
  })

  it('never resends a write that may have reached a server', async () => {
    const calls: RecordedCall[] = []
    const client = createClient([502], calls, [], ['https://api-a.example.com/api/v1', 'https://api-b.example.com/api/v1'])
    const outcome = await client.post('/gifts', {}).then(() => 'sent', () => 'failed')
    expect(outcome).toBe('failed')
    expect(calls).toHaveLength(1)
  })

  it('retries reads on transient failures and sends the anti-CSRF header', async () => {
    const calls: RecordedCall[] = []
    const result = await createClient([502, 0], calls).get<{ ok: boolean }>('/settings')
    expect(result.ok).toBe(true)
    expect(calls).toHaveLength(3)
    expect(calls[0]!.url).toBe('/api/v1/settings')
    expect(calls[0]!.options.headers['x-requested-with']).toBe('lista-navidena')
  })

  it('never retries writes (they may already have been applied)', async () => {
    const calls: RecordedCall[] = []
    const reported: ApiError[] = []
    let failure: unknown = null
    try {
      await createClient([502], calls, reported).post('/gifts', { name: 'Tren' })
    }
    catch (error) {
      failure = error
    }
    expect(calls).toHaveLength(1)
    expect(failure).toBeTruthy()
    expect(reported).toHaveLength(1)
  })

  it('sanitises every response', async () => {
    const result = await createClient([], []).get<{ text: string }>('/settings')
    expect(result.text.includes('\u0000')).toBe(false)
  })

  it('rejects unsafe paths before sending anything', async () => {
    const calls: RecordedCall[] = []
    let failure: unknown = null
    try {
      await createClient([], calls).get('/../admin')
    }
    catch (error) {
      failure = error
    }
    expect(failure instanceof TypeError).toBe(true)
    expect(calls).toHaveLength(0)
  })
})
