import type { SetupDefaults, SetupState } from '../../shared/contracts/infrastructure'
import { DOCKER_INTERNAL_ORIGIN } from '../../shared/network/cors'
import { ADMIN, BASE_URL, SETUP_CODE } from './env'
import { TestClient } from './http-client'

/** Where the tests reach the API and the files once the site is installed (the stack's .env uses the same API path) */
export const TEST_API_ENTRY = '/api/v1'
export const TEST_FILE_ENTRY = '/cdn'

/** The test stack: mail only logged, any origin may call the API, and the hosts the tests use (with their port). */
function listTestOrigins(): string[] {
  const base = new URL(BASE_URL)
  const port = base.port ? `:${base.port}` : ''
  return [...new Set([base.origin, `http://localhost${port}`, `http://127.0.0.1${port}`])]
}

async function sendSetupStep(client: TestClient, method: 'POST' | 'PUT', path: string, json: unknown): Promise<void> {
  const response = await client.request(method, `/api/v1/setup${path}`, { json, headers: { 'x-setup-code': SETUP_CODE } })
  if (response.status >= 300) throw new Error(`Setup ${path} failed (${response.status}): ${JSON.stringify(response.body)}`)
}

/** Runs the first-run setup through the API when the stack is fresh (TEST_SETUP_CODE from the keys volume). */
export async function installTestSite(): Promise<void> {
  const client = new TestClient(BASE_URL)
  const state = await client.get<SetupState>('/api/v1/setup/state')
  if (!state.body.isPending) return
  if (!SETUP_CODE) throw new Error('Fresh stack: set TEST_SETUP_CODE (docker compose exec app cat /var/lib/lista-keys/SETUP_CODE)')
  const defaults = await client.get<SetupDefaults>('/api/v1/setup/defaults', { 'x-setup-code': SETUP_CODE })
  const { database, storage, buckets, network, access } = defaults.body.defaults
  await sendSetupStep(client, 'PUT', '/database', { connection: database })
  await sendSetupStep(client, 'PUT', '/mail', {
    transport: 'log', host: '', port: 2525, security: 'starttls', user: '', password: '', apiKey: '', fromName: 'Lista Navideña', fromAddress: 'no-reply@example.com',
  })
  await sendSetupStep(client, 'POST', '/finish', {
    locale: { structureLocale: 'es_CL', defaultLocale: 'es_CL', defaultLanguage: 'es', timeZone: 'America/Santiago' },
    administrator: { username: ADMIN.username, password: ADMIN.password, passwordConfirm: ADMIN.password, givenNames: 'Santa', familyNames: 'Claus', email: 'santa@example.com' },
    // The tests call the API at /api/v1 on the site (and Docker's address for the sentinel); the files at /cdn/<bucket>
    network: {
      ...network, frontendOrigins: listTestOrigins(), apiEntries: [TEST_API_ENTRY, `${DOCKER_INTERNAL_ORIGIN}${TEST_API_ENTRY}`], cdnEntries: [TEST_FILE_ENTRY],
      corsMode: 'any',
    },
    storage,
    buckets,
    access: { ...access, registrationMode: 'request', requireEmailCode: true },
  })
}
