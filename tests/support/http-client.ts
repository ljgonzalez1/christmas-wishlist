import { BASE_URL } from './env'

export interface TestResponse<TBody> {
  status: number
  body: TBody
  headers: Headers
}

export interface RequestOptions {
  json?: unknown
  form?: FormData
  headers?: Record<string, string>
  /** false = leave out the anti-CSRF header (to test that it is required) */
  sendsCsrfHeader?: boolean
}

const CSRF_HEADER_VALUE = 'lista-navidena'
const EXPIRED_COOKIE = /max-age=0|expires=thu, 01 jan 1970/i

/** HTTP client for the running stack with a minimal cookie jar and the anti-CSRF header. */
export class TestClient {
  readonly cookies = new Map<string, string>()

  constructor(readonly baseUrl = BASE_URL, readonly userAgent = 'Mozilla/5.0 (X11; Linux x86_64) IntegrationTest') {}

  private storeCookies(response: Response): void {
    for (const setCookie of response.headers.getSetCookie()) {
      const [pair = ''] = setCookie.split(';')
      const separator = pair.indexOf('=')
      const name = pair.slice(0, separator).trim()
      const value = pair.slice(separator + 1).trim()
      if (!value || EXPIRED_COOKIE.test(setCookie)) this.cookies.delete(name)
      else this.cookies.set(name, value)
    }
  }

  private buildHeaders(options: RequestOptions): Record<string, string> {
    const headers: Record<string, string> = { 'user-agent': this.userAgent, ...options.headers }
    if (options.sendsCsrfHeader !== false) headers['x-requested-with'] = CSRF_HEADER_VALUE
    if (this.cookies.size) headers.cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ')
    if (options.json !== undefined) headers['content-type'] = 'application/json'
    return headers
  }

  async request<TBody = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<TestResponse<TBody>> {
    const body = options.json === undefined ? options.form : JSON.stringify(options.json)
    const response = await fetch(`${this.baseUrl}${path}`, { method, headers: this.buildHeaders(options), body, redirect: 'manual' })
    this.storeCookies(response)
    const type = response.headers.get('content-type') ?? ''
    const parsed = type.includes('json') ? await response.json() : await response.text()
    return { status: response.status, body: parsed as TBody, headers: response.headers }
  }

  get<TBody = unknown>(path: string, headers?: Record<string, string>) {
    return this.request<TBody>('GET', path, { headers })
  }

  post<TBody = unknown>(path: string, json: unknown = {}) {
    return this.request<TBody>('POST', path, { json })
  }

  put<TBody = unknown>(path: string, json: unknown) {
    return this.request<TBody>('PUT', path, { json })
  }

  patch<TBody = unknown>(path: string, json: unknown) {
    return this.request<TBody>('PATCH', path, { json })
  }

  delete<TBody = unknown>(path: string, json?: unknown) {
    return this.request<TBody>('DELETE', path, json === undefined ? {} : { json })
  }

  /** multipart/form-data with a JSON "data" part and, optionally, one file. */
  sendMultipart<TBody = unknown>(method: string, path: string, data: unknown, file: { field: string, content: Buffer, type: string, name: string } | null = null) {
    const form = new FormData()
    form.append('data', JSON.stringify(data))
    if (file) form.append(file.field, new Blob([new Uint8Array(file.content)], { type: file.type }), file.name)
    return this.request<TBody>(method, path, { form })
  }
}
