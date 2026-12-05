import { describe, expect, it } from 'vitest'
import { chooseUpgradeBuckets, upgradeBootstrapValue } from '../../server/core/config/bootstrap-upgrade'
import { judgeExistingSchema } from '../../server/modules/bootstrap/schema-compatibility'
import { convertLegacyNetwork, isLegacyNetwork } from '../../shared/network/legacy-network'
import { networkSettingsSchema } from '../../shared/validation/infrastructure'

const ENV_BUCKETS = { assets: 'assets', profiles: 'profiles', gifts: 'gifts', app: 'app' }
const V16_INIT = '3fa4a9ac5b329c0e115649e22cd432adc44c4a4ad29fdb991321d8e32209cc99'
const V16_STORE_FILES = '1cb5f725c6abae092b516eb3852e3d9cb529ce480beb10f2fbe2fda64a4fbe73'

const V16_BOOTSTRAP = {
  database: { host: 'db', port: 5432, name: 'lista', user: 'lista', password: 'x', ssl: false },
  storage: { driver: 's3', endpoint: 'http://storage:3900', region: 'garage', bucket: 'lista', accessKey: 'GK1', secretKey: 's', forcePathStyle: true, directory: '/data/files/storage' },
  setupCompletedAt: '2026-11-01T10:00:00.000Z',
}

describe('upgrade from 16.1: the database', () => {
  it('migrates a 16.1 database in place (same release line)', () => {
    const files = [
      { version: '001_init', sql: '', checksum: V16_INIT },
      { version: '016_01_store_files', sql: '', checksum: V16_STORE_FILES },
      { version: '016_02_upgrade', sql: '', checksum: 'new' },
    ]
    const applied = [{ version: '001_init', checksum: V16_INIT }, { version: '016_01_store_files', checksum: V16_STORE_FILES }]
    expect(judgeExistingSchema({ applied, hasMigrationTable: true, hasAccountsTable: true }, files)).toEqual({ kind: 'compatible' })
  })
})

describe('upgrade from 16.1: bootstrap.json', () => {
  it('keeps the setup finished, the connection and its keys, and remembers the old bucket', () => {
    const { value, isChanged } = upgradeBootstrapValue(V16_BOOTSTRAP, ENV_BUCKETS)
    expect(isChanged).toBe(true)
    expect(value.setupCompletedAt).toBe(V16_BOOTSTRAP.setupCompletedAt)
    expect(value.database).toEqual(V16_BOOTSTRAP.database)
    expect(value.storage).toEqual({ driver: 's3', endpoint: 'http://storage:3900', region: 'garage', accessKey: 'GK1', secretKey: 's', forcePathStyle: true, directory: '/data/files/storage' })
    expect(value.buckets).toEqual(ENV_BUCKETS)
    expect(value.legacyStorage).toEqual({ bucket: 'lista', copiedAt: null })
  })

  it('leaves a file of this release untouched', () => {
    const current = { ...V16_BOOTSTRAP, storage: { ...V16_BOOTSTRAP.storage, bucket: undefined }, buckets: ENV_BUCKETS, legacyStorage: null }
    delete (current.storage as Record<string, unknown>).bucket
    expect(upgradeBootstrapValue(current, ENV_BUCKETS).isChanged).toBe(false)
  })

  it('never names a new bucket like the old one', () => {
    const buckets = chooseUpgradeBuckets(ENV_BUCKETS, 'gifts')
    expect(buckets.gifts).not.toBe('gifts')
    expect(new Set(Object.values(buckets)).size).toBe(4)
  })

  it('the local folder of 16 is the old "bucket" (its root)', () => {
    const local = { ...V16_BOOTSTRAP, storage: { ...V16_BOOTSTRAP.storage, driver: 'local', endpoint: '' } }
    expect(upgradeBootstrapValue(local, ENV_BUCKETS).value.legacyStorage).toEqual({ bucket: '', copiedAt: null })
  })

  it('a setup that never finished keeps no old bucket and lets the setup name the buckets', () => {
    const unfinished = { ...V16_BOOTSTRAP, setupCompletedAt: null }
    const { value } = upgradeBootstrapValue(unfinished, ENV_BUCKETS)
    expect(value.buckets).toBe(null)
    expect(value.legacyStorage).toBe(null)
  })
})

describe('upgrade from 16.1: network settings keep the same addresses', () => {
  const legacy = {
    frontendOrigins: ['https://regalos.familita.cl', 'https://navidad.familita.cl'],
    apiOrigins: ['*', 'https://api.navidad.familita.cl'],
    apiPath: '/api-mia/1234',
    cdnOrigins: ['https://cdn.regalos.familita.cl'],
    cdnPath: '/el-cdn/datos',
    corsMode: 'auto',
    corsOrigins: [],
    trustedProxies: { frontend: ['private'], api: ['private'], cdn: ['private'] },
    cookieDomain: '.familita.cl',
    userPathTemplate: '/me/${USERNAME}/',
  }

  it('recognises the shape of 16', () => {
    expect(isLegacyNetwork(legacy)).toBe(true)
    expect(isLegacyNetwork({ ...legacy, apiEntries: [] })).toBe(false)
  })

  it('the API answers where it did ("<path>/v1"), the photos at their path, and nothing else changes', () => {
    const converted = convertLegacyNetwork(legacy)
    expect(converted.apiEntries).toEqual(['/api-mia/1234/v1', 'https://api.navidad.familita.cl/api-mia/1234/v1', 'https://api.navidad.familita.cl/v1'])
    expect(converted.cdnEntries).toEqual(['https://cdn.regalos.familita.cl/el-cdn/datos', 'https://cdn.regalos.familita.cl'])
    expect(converted.frontendOrigins).toEqual(legacy.frontendOrigins)
    expect(converted.cookieDomain).toBe('.familita.cl')
    expect(networkSettingsSchema.safeParse(converted).success).toBe(true)
  })

  it('the defaults of 16 become /api/v1 and /cdn on every page host', () => {
    const converted = convertLegacyNetwork({ ...legacy, frontendOrigins: ['*'], apiOrigins: ['*'], apiPath: '/api', cdnOrigins: ['*'], cdnPath: '/cdn' })
    expect(converted.apiEntries).toEqual(['/api/v1'])
    expect(converted.cdnEntries).toEqual(['/cdn'])
  })
})
