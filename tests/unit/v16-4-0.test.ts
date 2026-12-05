import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { listAccountMenuEntries } from '../../app/utils/account-menu'
import { decideAccess, SESSION_ENDED_PATH } from '../../app/utils/access-rules'
import { forgetSnapshots, keepSnapshot, readSnapshot } from '../../app/utils/data-snapshots'
import { createEmptyGiftForm } from '../../app/utils/gift-form-values'
import { canUseBaseline, readBaselineIncludes } from '../../server/modules/bootstrap/schema-baseline'
import { chooseServedSize } from '../../server/modules/images/served-size'
import { listAvatarTierUrls, listAvatarVariantSides, listVariantSides } from '../../shared/media/photo-tiers'
import { giftCreateSchema } from '../../shared/validation/gift'

const PHOTO = 'https://cdn.example.com/profiles/a1b2c3d4e5f6/abcdefghijklmnop1234.webp?t=sig.nature'

describe('16.4: profile photos in three steps', () => {
  it('a 256 px profile photo gets 16 and 64 px copies, and loads 16 → 64 → the photo', () => {
    expect(listAvatarVariantSides(256, 256)).toEqual([16, 64])
    expect(listAvatarVariantSides(48, 48)).toEqual([16])
    expect(listAvatarTierUrls(PHOTO)).toEqual([
      'https://cdn.example.com/profiles/a1b2c3d4e5f6/abcdefghijklmnop1234.16.webp?t=sig.nature',
      'https://cdn.example.com/profiles/a1b2c3d4e5f6/abcdefghijklmnop1234.64.webp?t=sig.nature',
      PHOTO,
    ])
    // The default picture of the site is one file
    expect(listAvatarTierUrls('/site/avatar-default.svg')).toEqual(['/site/avatar-default.svg'])
    // Gift photos keep their sizes (16.10.2: plus 64 and 128)
    expect(listVariantSides(300, 256, true)).toEqual([64, 128, 256, 512, 1024])
  })

  it('serves a copy once made, the photo (never kept as the copy) until then, and the photo itself for 256 and up', () => {
    const avatar = { kind: 'avatar', width: 256, height: 256 }
    expect(chooseServedSize({ ...avatar, variants: [16, 64] }, 16)).toEqual({ side: 16, isStandIn: false })
    expect(chooseServedSize({ ...avatar, variants: [] }, 64)).toEqual({ side: null, isStandIn: true })
    expect(chooseServedSize({ ...avatar, variants: [16, 64] }, 256)).toEqual({ side: null, isStandIn: false })
    expect(chooseServedSize({ ...avatar, variants: [16, 64] }, null)).toEqual({ side: null, isStandIn: false })
  })
})

describe('16.4: one star unless chosen', () => {
  it('a new gift starts with one star (form and API alike)', () => {
    const rules = { giftFieldModes: {}, quantityMode: 'available', amountLimits: { maximum: 1, moneyDefaultMax: 0, giftcardDefaultMax: 0 } } as unknown as Parameters<typeof createEmptyGiftForm>[1]
    expect(createEmptyGiftForm('item', rules).priority).toBe(1)
    const parsed = giftCreateSchema.safeParse({ acknowledgedNoGuarantee: true, kind: 'item', name: 'Bufanda' })
    expect(parsed.success && parsed.data.priority).toBe(1)
  })
})

describe('16.4: the home page and an ended session', () => {
  const base = { path: '/', fullPath: '/', isImpersonating: false, isMaintenance: false, isSetupPending: false }
  const member = { role: 'user', publicId: 'a00000000002', mustChangePassword: false } as const

  it('a member with a session sees their home; a guest the landing; a browser whose session ended the sign-in form', () => {
    expect(decideAccess({ ...base, account: member })).toEqual({ kind: 'allow' })
    expect(decideAccess({ ...base, account: null })).toEqual({ kind: 'allow' })
    expect(decideAccess({ ...base, account: null, hadSession: true })).toEqual({ kind: 'redirect', path: SESSION_ENDED_PATH })
    expect(SESSION_ENDED_PATH).toBe('/auth?session=ended')
    // Only the home page: other public pages stay where they are
    expect(decideAccess({ ...base, path: '/auth', fullPath: '/auth', account: null, hadSession: true })).toEqual({ kind: 'allow' })
  })
})

describe('16.4: the account menu', () => {
  it('lists one option per line in the asked order; members also get notifications and their list', () => {
    expect(listAccountMenuEntries({ canInstall: true, isMember: true })).toEqual(['install', 'notifications', 'profile', 'list', 'theme', 'language', 'about', 'signOut'])
    expect(listAccountMenuEntries({ canInstall: false, isMember: false })).toEqual(['profile', 'theme', 'language', 'about', 'signOut'])
  })
})

describe('16.4: pages open from the copy kept in the tab', () => {
  it('keeps a copy per key that the page cannot change by accident, and forgets everything on sign-out', () => {
    const list = [{ id: 'a', name: 'Bufanda' }]
    keepSnapshot('user|explore|', list)
    list[0]!.name = 'changed'
    expect(readSnapshot<typeof list>('user|explore|')).toEqual([{ id: 'a', name: 'Bufanda' }])
    expect(readSnapshot('other|explore|')).toBeUndefined()
    forgetSnapshots()
    expect(readSnapshot('user|explore|')).toBeUndefined()
  })
})

describe('16.4: a new installation is the latest schema at once', () => {
  const migrations = readdirSync('server/assets/migrations').filter(file => file.endsWith('.sql')).sort().map(file => ({ version: file.replace(/\.sql$/, ''), sql: '', checksum: '' }))
  const baselineSql = readFileSync('server/assets/schema/current.sql', 'utf8')

  it('contains every migration, so nothing of 16.1 runs on an empty database', () => {
    const includes = readBaselineIncludes(baselineSql)
    expect(includes).toEqual(migrations.map(file => file.version))
    expect(canUseBaseline({ sql: baselineSql, includes }, migrations)).toBe(true)
    expect(baselineSql).not.toMatch(/ALTER TABLE \w+ ADD COLUMN/)
  })

  it('is never used when it names a migration this release does not have, or in another order', () => {
    expect(canUseBaseline({ sql: baselineSql, includes: ['001_init', '099_unknown'] }, migrations)).toBe(false)
    expect(canUseBaseline({ sql: baselineSql, includes: ['016_01_store_files', '001_init'] }, migrations)).toBe(false)
    expect(canUseBaseline(null, migrations)).toBe(false)
  })
})
