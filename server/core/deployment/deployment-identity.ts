import { createHash } from 'node:crypto'

/**
 * Deployment identity: a stable UUID derived from the code hash (computed at build time), the database schema hash
 * and the random seed created with the database. New code, a new schema or a new database means a new deployment:
 * browsers drop their caches. 16.11.1: sessions and e-mailed links of an earlier deployment OF THIS DATABASE keep
 * working (an upgrade no longer signs everybody out); a token from another database (a new installation) does not.
 */
export interface DeploymentIdentity {
  id: string
  codeHash: string
  schemaHash: string
  version: string
  since: Date
}

const DERIVATION_LABEL = 'lista-deployment-v1'
const CODE_HASH_PATTERN = /^[0-9a-f]{64}$/

let currentIdentity: DeploymentIdentity | null = null
/** Every deployment this database has seen (its deployment_history), read when the deployment is registered */
let knownDeploymentIds: ReadonlySet<string> = new Set()

/** UUID version 8 (RFC 9562, "custom") from the first 128 bits of a hex digest. */
export function convertDigestToUuid(hexDigest: string): string {
  const digits = hexDigest.slice(0, 32).split('')
  digits[12] = '8'
  digits[16] = ((Number.parseInt(digits[16]!, 16) & 0x3) | 0x8).toString(16)
  const joined = digits.join('')
  return `${joined.slice(0, 8)}-${joined.slice(8, 12)}-${joined.slice(12, 16)}-${joined.slice(16, 20)}-${joined.slice(20, 32)}`
}

export function computeDeploymentId(codeHash: string, schemaHash: string, seed: string): string {
  const digest = createHash('sha256').update(`${DERIVATION_LABEL}\n${codeHash}\n${schemaHash}\n${seed}`).digest('hex')
  return convertDigestToUuid(digest)
}

/** The build's code hash ("development" when running `nuxt dev`). */
export function getCodeHash(): string {
  const configured = String(useRuntimeConfig().public.codeHash ?? '')
  return CODE_HASH_PATTERN.test(configured) ? configured : 'development'
}

export function getAppVersion(): string {
  return String(useRuntimeConfig().public.appVersion ?? '')
}

export function getCurrentDeployment(): DeploymentIdentity | null {
  return currentIdentity
}

/** The current deployment ID ('' while starting up). */
export function getDeploymentId(): string {
  return currentIdentity?.id ?? ''
}

export function setCurrentDeployment(identity: DeploymentIdentity, earlierIds: readonly string[] = []): void {
  currentIdentity = identity
  knownDeploymentIds = new Set([...earlierIds, identity.id])
}

/**
 * Whether a token's deployment is this one or an earlier one of the same database (16.11.1). False while starting
 * up (nothing is known yet): callers must not take that as a rejection (see authentication).
 */
export function isKnownDeployment(deploymentId: string): boolean {
  return knownDeploymentIds.has(deploymentId)
}
