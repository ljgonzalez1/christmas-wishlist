import { createRequestKey, REQUEST_KEY_HEADER } from '#shared/http/request-key'
import { sanitizeDeep } from '#shared/text/deep-sanitize'
import { cleanRequestPayload, isRawPayloadKey } from '#shared/text/payload-sanitizer'
import { ApiError, NETWORK_FAILURE_STATUS } from './api-error'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
export type QueryValue = string | number | boolean | null | undefined
export type QueryParameters = Record<string, QueryValue>

export interface RawRequestOptions {
  method: HttpMethod
  body?: unknown
  query?: QueryParameters
  headers: Record<string, string>
  /** "include": the session cookie also travels to an API on a sibling host (CORS allows it for listed origins) */
  credentials: 'include'
  retry: 0
  /** Milliseconds before giving up (a hanging connection becomes a network failure, retried for reads) */
  timeout: number
}

/** The framework fetcher ($fetch / useRequestFetch): resolves with the parsed body, rejects on HTTP errors. */
export type RawFetcher = <TResponse>(url: string, options: RawRequestOptions) => Promise<TResponse>

export interface ApiClientDependencies {
  fetcher: RawFetcher
  /** Headers added to every request (anti-CSRF marker, forwarded proxy headers, tab instance) */
  buildHeaders: () => Record<string, string>
  /** API bases to try, in order of priority ("/v17", or absolute ones when the API lives elsewhere) */
  listBases: () => string[]
  describeFailure: (failure: unknown) => ApiError
  /** Called once per failed request, after the retries (session expiry, maintenance, unstable system…) */
  reportFailure: (error: ApiError) => void
  /** Offline or in maintenance: writes stop at once with this message instead of hanging (null: this one may go) */
  readOfflineMessage?: (path: string) => string | null
  /** How long each answered request took; Infinity when a read only arrived after retrying (lost packets) */
  reportResponseTime?: (elapsedMs: number) => void
  /** The pause between two tries of a read (tests pass one that does not wait) */
  waitBeforeRetry?: (milliseconds: number) => Promise<void>
}

/** 16.10.3: the key a write travels with; give the same one to send the same write again (a retry of a form). */
export interface WriteOptions {
  requestKey?: string
}

/**
 * Typed access to API v1. Every response is sanitised; every failure is an ApiError. With several API addresses,
 * they are tried in their order of priority: an unreachable one is skipped for the next (reads on any transport
 * failure, writes when no answer came) and rests for a while (tried last) before it is first again. 16.10.3: every
 * write carries one key for all the addresses it tries, so a write that did arrive but whose answer was lost is not
 * applied twice (the server answers the repeat with the first answer).
 */
export interface ApiClient {
  get<TResponse>(path: string, query?: QueryParameters): Promise<TResponse>
  post<TResponse>(path: string, body?: unknown, options?: WriteOptions): Promise<TResponse>
  put<TResponse>(path: string, body?: unknown, options?: WriteOptions): Promise<TResponse>
  patch<TResponse>(path: string, body?: unknown, options?: WriteOptions): Promise<TResponse>
  delete<TResponse>(path: string, body?: unknown, options?: WriteOptions): Promise<TResponse>
}

interface RequestPayload {
  body?: unknown
  query?: QueryParameters
  /** Writes: the same key for every address tried, so the server applies the write once */
  requestKey?: string
}

/** Reads are retried quietly before giving up; writes never are (they may have been applied). */
const READ_RETRY_DELAYS_MS = [400, 1200, 3000]
/** Slow mobile links: reads get 15 s, writes 30 s and uploads 90 s before counting as a network failure */
const READ_TIMEOUT_MS = 15_000
const WRITE_TIMEOUT_MS = 30_000
const UPLOAD_TIMEOUT_MS = 90_000
const TRANSIENT_STATUSES: ReadonlySet<number> = new Set([0, 502, 504])
const SERVICE_UNAVAILABLE_STATUS = 503

function assertSafePath(path: string): void {
  if (!path.startsWith('/') || path.includes('..') || path.includes('//')) throw new TypeError(`Invalid API path: ${path}`)
}

/** The service worker's answer for a read only this device could give and has no copy of: final, never retried */
const NO_DEVICE_COPY_CODE = 'errors.offlineNoCopy'

function isTransientFailure(error: ApiError): boolean {
  if (error.code === NO_DEVICE_COPY_CODE) return false
  if (TRANSIENT_STATUSES.has(error.status)) return true
  return error.status === SERVICE_UNAVAILABLE_STATUS && error.hasDetail('systemUnstable')
}

function waitFor(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds))
}

/**
 * No HTTP answer at all (offline, refused, DNS, a cut connection). 16.13.1: named for what it says — the request may
 * still have reached the server (a cut after it was received). Writes move on to another address anyway: they carry
 * their request key, so the server applies them once (request-replay.ts, created-once.ts).
 */
function hasNoResponse(error: ApiError): boolean {
  return error.status === 0
}

function isFormData(body: unknown): body is FormData {
  return typeof FormData !== 'undefined' && body instanceof FormData
}

/** Uploads: every text field cleaned like a JSON body; files travel untouched. */
function cleanFormData(form: FormData): FormData {
  const cleaned = new FormData()
  for (const [key, value] of form.entries()) {
    if (typeof value !== 'string' || isRawPayloadKey(key)) cleaned.append(key, value)
    else cleaned.append(key, cleanRequestPayload(value))
  }
  return cleaned
}

/** What leaves the browser is cleaned first (throws PayloadRejectedError for oversized structures). */
function cleanPayload(payload: RequestPayload): RequestPayload {
  const body = isFormData(payload.body) ? cleanFormData(payload.body) : cleanRequestPayload(payload.body)
  return { body, query: payload.query ? cleanRequestPayload(payload.query) : undefined }
}

/** An address that did not answer waits this long behind the others before it is first again */
const FAILED_BASE_REST_MS = 30_000

export function createApiClient(dependencies: ApiClientDependencies, now: () => number = Date.now): ApiClient {
  const restingUntil = new Map<string, number>()

  /** Priority order, the resting ones last (in their own order): a failed first address is not waited for every time. */
  function listOrderedBases(): string[] {
    const bases = dependencies.listBases()
    const isResting = (base: string): boolean => (restingUntil.get(base) ?? 0) > now()
    return [...bases.filter(base => !isResting(base)), ...bases.filter(isResting)]
  }

  async function sendOnce<TResponse>(base: string, method: HttpMethod, path: string, payload: RequestPayload): Promise<TResponse> {
    const headers = dependencies.buildHeaders()
    if (payload.body !== undefined && !isFormData(payload.body)) headers['content-type'] = 'application/json'
    if (payload.requestKey) headers[REQUEST_KEY_HEADER] = payload.requestKey
    const timeout = method === 'GET' ? READ_TIMEOUT_MS : isFormData(payload.body) ? UPLOAD_TIMEOUT_MS : WRITE_TIMEOUT_MS
    const startedAt = Date.now()
    const response = await dependencies.fetcher<TResponse>(`${base}${path}`, {
      method, body: payload.body, query: payload.query, headers, credentials: 'include', retry: 0, timeout,
    })
    dependencies.reportResponseTime?.(Date.now() - startedAt)
    restingUntil.delete(base)
    return sanitizeDeep(response)
  }

  /** One attempt over every address: the next one is tried while the failure allows it. */
  async function sendToAnyBase<TResponse>(method: HttpMethod, path: string, payload: RequestPayload): Promise<TResponse> {
    const bases = listOrderedBases()
    for (const [index, base] of bases.entries()) {
      try {
        return await sendOnce<TResponse>(base, method, path, payload)
      }
      catch (failure) {
        const error = dependencies.describeFailure(failure)
        const canMoveOn = index < bases.length - 1 && (method === 'GET' ? isTransientFailure(error) : hasNoResponse(error))
        if (hasNoResponse(error) || isTransientFailure(error)) restingUntil.set(base, now() + FAILED_BASE_REST_MS)
        if (!canMoveOn) throw failure
      }
    }
    throw new TypeError('No API address configured')
  }

  async function send<TResponse>(method: HttpMethod, path: string, rawPayload: RequestPayload): Promise<TResponse> {
    assertSafePath(path)
    const offlineMessage = method === 'GET' ? null : dependencies.readOfflineMessage?.(path) ?? null
    if (offlineMessage) {
      const error = new ApiError({ status: NETWORK_FAILURE_STATUS, code: 'errors.offline', message: offlineMessage, fieldErrors: {}, details: {} })
      dependencies.reportFailure(error)
      throw error
    }
    const retryDelays = method === 'GET' ? READ_RETRY_DELAYS_MS : []
    const requestKey = method === 'GET' ? undefined : rawPayload.requestKey ?? createRequestKey()
    for (let attempt = 0; ; attempt++) {
      try {
        const answer = await sendToAnyBase<TResponse>(method, path, { ...cleanPayload(rawPayload), requestKey })
        if (attempt > 0) dependencies.reportResponseTime?.(Number.POSITIVE_INFINITY)
        return answer
      }
      catch (failure) {
        const error = dependencies.describeFailure(failure)
        const retryDelay = retryDelays[attempt]
        if (retryDelay !== undefined && isTransientFailure(error)) {
          await (dependencies.waitBeforeRetry ?? waitFor)(retryDelay)
          continue
        }
        dependencies.reportFailure(error)
        throw error
      }
    }
  }

  return {
    get: (path, query) => send('GET', path, { query }),
    post: (path, body, options) => send('POST', path, { body, requestKey: options?.requestKey }),
    put: (path, body, options) => send('PUT', path, { body, requestKey: options?.requestKey }),
    patch: (path, body, options) => send('PATCH', path, { body, requestKey: options?.requestKey }),
    delete: (path, body, options) => send('DELETE', path, { body, requestKey: options?.requestKey }),
  }
}
