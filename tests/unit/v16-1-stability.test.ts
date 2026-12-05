import { mkdtemp, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { SHARP_WEBP_OPTIONS, WEBP } from '../../shared/config/webp'
import { LOG_ARCHIVE_NAME_PATTERN, LOG_CURRENT_FILE } from '../../shared/constants/log-files'
import { PROBLEM_FINGERPRINT_PATTERN } from '../../shared/domain/problem-kinds'
import { openLogFile } from '../../server/core/logging/log-file'
import { createSingleFileTar } from '../../server/core/logging/tar-archive'
import { adoptDrawnPicture } from '../../server/modules/images/image-processing'
import { describeImageWork, runImageWork, runInBackgroundLane } from '../../server/modules/images/image-work'
import { readProblemLog } from '../../server/modules/logs/problem-log-reader'
import { describeDerivedRasters, isDerivedRaster } from '../../server/modules/site-assets/derived-site-rasters'
import { buildArtKey, buildDerivedKey, buildLogCopyKey, isLogCopyKey, isValidFileKey } from '../../server/modules/storage/file-keys'

function wait(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds))
}

describe('one WebP quality for everything (87 %, lossy)', () => {
  it('is kept in one config file, for sharp and for the browser', () => {
    expect(WEBP.quality).toBe(87)
    expect(WEBP.browserQuality).toBeCloseTo(0.87)
    expect(SHARP_WEBP_OPTIONS).toMatchObject({ quality: 87, lossless: false, nearLossless: false })
  })

  it('a picture the server drew is adopted as it is, without encoding it again', async () => {
    const webp = await sharp({ create: { width: 320, height: 200, channels: 4, background: { r: 200, g: 20, b: 40, alpha: 1 } } }).webp(SHARP_WEBP_OPTIONS).toBuffer()
    const adopted = adoptDrawnPicture(webp)
    expect(adopted.data).toBe(webp)
    expect([adopted.width, adopted.height]).toEqual([320, 200])
    expect(() => adoptDrawnPicture(Buffer.from('not a picture at all, just text'))).toThrow()
  })
})

describe('image work never takes the whole thread pool', () => {
  it('runs at most the limit of each lane at once, and nested work reuses its slot', async () => {
    let running = 0
    let peak = 0
    const runJob = () => runImageWork(async () => {
      running++
      peak = Math.max(peak, running)
      await wait(15)
      // Nested image work (a helper that is itself wrapped) must not wait for a second slot
      await runImageWork(async () => wait(1))
      running--
    })
    await runInBackgroundLane(() => Promise.all([runJob(), runJob(), runJob(), runJob()]))
    expect(peak).toBe(describeImageWork().background.limit)
    expect(describeImageWork().background).toMatchObject({ active: 0, waiting: 0 })
    peak = 0
    await Promise.all(Array.from({ length: 12 }, runJob))
    expect(peak).toBeLessThanOrEqual(describeImageWork().request.limit)
    expect(describeImageWork().request).toMatchObject({ active: 0, waiting: 0 })
  })

  it('a failing job frees its slot', async () => {
    await expect(runInBackgroundLane(() => runImageWork(() => Promise.reject(new Error('broken picture'))))).rejects.toThrow('broken picture')
    await runInBackgroundLane(() => runImageWork(async () => undefined))
    expect(describeImageWork().background.active).toBe(0)
  })
})

describe('copies of the log on the photo address', () => {
  const UUID = '3f2b8c1e-9a4d-4c7b-8e21-5d6f7a8b9c0d'

  it('live under a random uuid (v4) only, never a guessable or traversing name', () => {
    expect(buildLogCopyKey(UUID, 'log')).toBe(`_logs/${UUID}.log`)
    expect(isLogCopyKey(`_logs/${UUID}.tar.gz`)).toBe(true)
    expect(isValidFileKey('app', `_logs/${UUID}.log`)).toBe(true)
    // Only in the app bucket: the photo buckets never hold a copy of the log
    expect(isValidFileKey('gifts', `_logs/${UUID}.log`)).toBe(false)
    for (const key of ['_logs/lista.log', `_logs/${UUID}.txt`, `_logs/../${UUID}.log`, '_logs/00000000-0000-1000-8000-000000000000.log', `_logs/${UUID.toUpperCase()}.log`]) {
      expect(isLogCopyKey(key)).toBe(false)
    }
    expect(() => buildLogCopyKey('not-a-uuid', 'log')).toThrow()
  })

  it('the log files and the problem ids follow one rule on both sides', () => {
    expect(LOG_CURRENT_FILE).toBe('lista.log')
    expect(LOG_ARCHIVE_NAME_PATTERN.test('lista-20261126T235910Z.tar.gz')).toBe(true)
    expect(PROBLEM_FINGERPRINT_PATTERN.test('7add5ecdb584cf1dac27885597190ee5')).toBe(true)
    // The dismiss button used to require 64 characters while problems have 32: it always failed
    expect(PROBLEM_FINGERPRINT_PATTERN.test('7add5ecdb584cf1d')).toBe(true)
    expect(PROBLEM_FINGERPRINT_PATTERN.test('../../etc/passwd')).toBe(false)
  })
})

describe('the lines of one problem in the log', () => {
  const FINGERPRINT = '7add5ecdb584cf1dac27885597190ee5'

  it('finds every occurrence with the lines around it, in the current file and the archives', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'ln-log-'))
    await mkdir(join(directory, 'archive'))
    const archived = ['2026-11-25T10:00:00.000Z INFO  request {"path":"/explore"}', `2026-11-25T10:00:01.000Z ERROR GET /explore: boom {"fingerprint":"${FINGERPRINT}"}`, '2026-11-25T10:00:02.000Z INFO  after']
    await writeFile(join(directory, 'archive', 'lista-20261125T100500Z.tar.gz'), gzipSync(createSingleFileTar('lista-20261125T100500Z.log', Buffer.from(`${archived.join('\n')}\n`))))
    const current = [
      ...Array.from({ length: 10 }, (_, index) => `2026-11-26T23:59:0${index % 10}.000Z DEBUG line ${index}`),
      `2026-11-26T23:59:10.335Z ERROR HEAD /favicon.ico: Error: Cannot set headers {"fingerprint":"${FINGERPRINT}","kind":"unexpected"}`,
      '2026-11-26T23:59:10.400Z INFO  request {"method":"GET","path":"/api/v1/settings","status":200,"ms":3079}',
      '2026-11-26T23:59:11.000Z ERROR something else {"fingerprint":"0000000000000000ffffffffffffffff"}',
    ]
    await writeFile(join(directory, 'lista.log'), `${current.join('\n')}\n`)
    await openLogFile({ directory, maxMegabytes: 16, chunkMegabytes: 8, archives: 4 })
    const log = await readProblemLog(FINGERPRINT)
    expect(log.files).toEqual(['lista.log', 'lista-20261125T100500Z.tar.gz'])
    expect(log.isComplete).toBe(true)
    expect(log.entries).toHaveLength(2)
    // Oldest first: the archive's occurrence, then the current file's with up to 6 lines before and 3 after
    expect(log.entries[0]!.lines).toEqual(archived)
    const newest = log.entries[1]!.lines
    expect(newest).toHaveLength(6 + 1 + 2)
    expect(newest[6]).toContain('Cannot set headers')
    expect(newest.at(-1)).toContain('something else')
  })
})

describe('SVG pictures are rasterized once', () => {
  it('the default pictures have a WebP twin whose fingerprint follows its SVG (known before it is drawn)', () => {
    expect(isDerivedRaster('gift-default.webp')).toBe(true)
    expect(isDerivedRaster('hero-1920.webp')).toBe(false)
    const first = describeDerivedRasters(new Map([['gift-default.svg', 'aaaa'], ['avatar-default.svg', 'bbbb']]))
    const changed = describeDerivedRasters(new Map([['gift-default.svg', 'cccc'], ['avatar-default.svg', 'bbbb']]))
    expect(first.get('gift-default.webp')).not.toBe(changed.get('gift-default.webp'))
    expect(first.get('avatar-default.webp')).toBe(changed.get('avatar-default.webp'))
    expect(describeDerivedRasters(new Map()).size).toBe(0)
    // Each one is kept in the assets bucket under its fingerprint; the drawn gift pictures in the gifts bucket
    expect(buildDerivedKey('gift-default', first.get('gift-default.webp')!.slice(0, 16))).toMatch(/^_derived\/gift-default-[0-9a-f]{16}\.webp$/)
    expect(buildArtKey('gifts', 'brand-0123456789abcdef', 'fedcba9876543210')).toBe('_art/brand-0123456789abcdef-fedcba9876543210.webp')
    expect(() => buildArtKey('profiles', '../x', 'fedcba9876543210')).toThrow()
  })
})
