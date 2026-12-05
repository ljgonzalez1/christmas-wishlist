import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** 16.12.0: the nginx inside the app's container (docker/app/nginx.conf, front-proxy.sh), checked without nginx. */
const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const CONFIG = read('docker/app/nginx.conf')
const SNIPPET = read('docker/app/nginx-storage-file.conf')
const SCRIPT = new URL('../../docker/app/front-proxy.sh', import.meta.url).pathname
const OWNER = '0b5e3c1a-1111-4222-8333-444455556666'

/** The regular expressions of the two file locations, as nginx (PCRE) reads them: JavaScript reads them alike */
function listFileLocations(): RegExp[] {
  return [...CONFIG.matchAll(/location ~ "(\^\(\?:\/\[\^\/\]\+\)\*[^"]+)" \{/g)].map(match => new RegExp(match[1]!))
}

function matchFile(path: string): { bucket: string, key: string } | null {
  for (const pattern of listFileLocations()) {
    const groups = pattern.exec(path)?.groups
    if (groups) return { bucket: groups.ln_bucket!, key: groups.ln_key! }
  }
  return null
}

describe('16.12.0 which addresses go straight to the storage', () => {
  it('photos, their copies and the shared drawings, at any file entry', () => {
    expect(listFileLocations()).toHaveLength(2)
    expect(matchFile(`/gifts/${OWNER}/AbCdEfGhIjKlMnOpQrSt.webp`)).toEqual({ bucket: 'gifts', key: `${OWNER}/AbCdEfGhIjKlMnOpQrSt.webp` })
    expect(matchFile(`/cdn/profiles/${OWNER}/AbCdEfGhIjKlMnOpQrSt.16.webp`)).toEqual({ bucket: 'profiles', key: `${OWNER}/AbCdEfGhIjKlMnOpQrSt.16.webp` })
    expect(matchFile('/v17/files/gifts/_art/giftcard-0123456789abcdef.webp')).toEqual({ bucket: 'gifts', key: '_art/giftcard-0123456789abcdef.webp' })
    expect(matchFile('/assets/icon-192.png')).toEqual({ bucket: 'assets', key: 'icon-192.png' })
    expect(matchFile('/assets/_derived/gift-default-0123456789abcdef.webp')).toEqual({ bucket: 'assets', key: '_derived/gift-default-0123456789abcdef.webp' })
  })

  it('never pages, the API, the build\'s files, addresses of before 16.12.0 or the storage\'s own files', () => {
    for (const path of ['/', '/me/ana', '/explore', '/_nuxt/entry.Ab12.js', '/_api/v1/health', '/v17/gifts/123', '/favicon.ico', '/robots.txt',
      '/gifts/a00000000001/AbCdEfGhIjKlMnOpQrSt.webp', `/gifts/${OWNER}/AbCdEfGhIjKlMnOpQrSt.32.webp`, '/assets/_manifest.json', '/assets/_probe/0123.txt',
      '/me/_payload.json', `/gifts/${OWNER}/../x.webp`]) {
      expect(matchFile(path), path).toBeNull()
    }
  })

  it('asks the app for whatever the storage does not answer, and only reads', () => {
    expect(SNIPPET).toContain('error_page 400 401 403 404 405 500 502 503 504 = @ln_app;')
    expect(SNIPPET).toMatch(/limit_except GET \{\s+deny all;\s+\}/)
    expect(SNIPPET).toContain('proxy_set_header Host $ln_bucket.web.garage.localhost;')
    expect(SNIPPET).toContain('proxy_set_header Cookie "";')
    expect(CONFIG).toContain('proxy_pass http://127.0.0.1:@APP_PORT@$request_uri;')
  })

  it('answers every page the same (public files), and the installed app asks for photos without credentials', () => {
    expect(SNIPPET).toContain('add_header Access-Control-Allow-Origin "*";')
    expect(SNIPPET).not.toContain('Access-Control-Allow-Credentials true')
    const worker = read('server/assets/sw-template.txt')
    expect(worker).toContain('const response = await fetchForCache(request, \'omit\')')
    expect(worker).toContain('fetchForCache(new Request(url, { credentials: \'omit\' }), \'omit\')')
    expect(worker).toContain('await fetch(photo, { credentials: \'omit\' })')
  })
})

describe('16.12.0 the configuration itself', () => {
  it('has balanced blocks, only known marks, and the storage part between its marks', () => {
    for (const text of [CONFIG, SNIPPET]) {
      const code = text.split('\n').map(line => line.replace(/#.*$/, '')).join('\n').replace(/"[^"]*"/g, '""')
      expect(code.split('{').length).toBe(code.split('}').length)
    }
    expect([...new Set(CONFIG.match(/@[A-Z_]+@/g))].sort()).toEqual(['@APP_PORT@', '@CONF_DIR@', '@RESOLVER@', '@RUN_DIR@', '@STORAGE_HOST@'])
    const storagePart = CONFIG.slice(CONFIG.indexOf('#@storage-begin'), CONFIG.indexOf('#@storage-end'))
    expect(storagePart).toContain('$ln_storage_web')
    expect(CONFIG.replace(storagePart, '')).not.toContain('$ln_storage')
  })

  it('passes everything else to the app as it came, any size, no time limit of its own', () => {
    for (const line of ['proxy_set_header Host $http_host;', 'proxy_set_header X-Ln-Peer $remote_addr;', 'proxy_set_header X-Ln-Handoff "";',
      'proxy_request_buffering off;', 'proxy_buffering off;', 'client_max_body_size 0;', 'proxy_read_timeout 3600s;', 'underscores_in_headers on;', 'access_log off;']) {
      expect(CONFIG).toContain(line)
    }
    expect(CONFIG).toContain('location ^~ /_ln_internal/ {\n      internal;')
  })
})

describe('16.12.0 the container starts it safely', () => {
  const readStorageHost = (environment: Record<string, string>): string => execFileSync('sh', ['-c', `. "${SCRIPT}"; lista_front_storage_host`], { env: { PATH: process.env.PATH ?? '', ...environment } }).toString()

  it('reads straight only from the bundled storage', () => {
    expect(readStorageHost({})).toBe('storage')
    expect(readStorageHost({ STORAGE_ENDPOINT: 'http://storage:3900/' })).toBe('storage')
    expect(readStorageHost({ STORAGE_ENDPOINT: 'https://s3.example.com' })).toBe('')
    expect(readStorageHost({ STORAGE_ENDPOINT: 'http://minio:9000' })).toBe('')
    expect(readStorageHost({ STORAGE_DRIVER: 'local' })).toBe('')
    expect(readStorageHost({ STORAGE_FORCE_PATH_STYLE: 'false' })).toBe('')
  })

  it('falls back to the app alone whenever the proxy cannot be used', () => {
    const script = read('docker/app/front-proxy.sh')
    expect(script).toContain('if ! lista_front_write_config || ! lista_front_nginx -t -q; then')
    expect(script).toContain('lista_front_give_up "nginx does not pass requests to the app"')
    expect(script).toContain('lista_front_give_up "nginx keeps stopping"')
    expect(script).toContain('off|false|0|no|none)')
    const entrypoint = read('docker/app/entrypoint.sh')
    expect(entrypoint).toContain('if [ "$role" = "app" ] && [ -r /usr/local/lib/lista/front-proxy.sh ]; then')
    const image = read('Dockerfile')
    expect(image).toContain('apk add --no-cache tini nginx ${PG_CLIENT_PACKAGE}')
    expect(image).toContain('COPY --chown=root:root --chmod=644 docker/app/nginx.conf docker/app/nginx-storage-file.conf /etc/lista/')
  })
})
