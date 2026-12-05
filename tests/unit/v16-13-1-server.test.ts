import { describe, expect, it } from 'vitest'
import { REQUEST_KEY_HEADER } from '../../shared/http/request-key'
import { UUID_PATTERN } from '../../shared/text/identifiers'
import { describeCamera, parseExifDateTime, readExifTexts, summarizeExifTexts } from '../../shared/media/exif-basics'
import { createPhotoEdit, measureCropPixels } from '../../app/utils/image/photo-edit-geometry'
import { ConflictError, NotFoundError } from '../../server/core/errors/app-errors'
import { forgetReplayOutcomes, runWriteOnce } from '../../server/core/http/request-replay'
import { createOnce, deriveCreatedId } from '../../server/core/http/created-once'

/** 16.13.1: writes applied once by operation, created ids that survive a lost answer, one EXIF parser, crop edges. */
interface FakeEvent {
  method: string
  path: string
  headers: Record<string, string>
  cookies: Record<string, string>
  context: { auth?: { sessionId: string, account: { id: string } } }
  responseHeaders: Record<string, string>
  node: { res: { statusCode: number } }
}

const globals = globalThis as unknown as Record<string, unknown>
globals.getRequestHeader = (event: FakeEvent, name: string) => event.headers[name.toLowerCase()]
globals.getCookie = (event: FakeEvent, name: string) => event.cookies[name]
globals.setResponseStatus = (event: FakeEvent, code: number) => {
  event.node.res.statusCode = code
}
globals.setResponseHeader = (event: FakeEvent, name: string, value: string) => {
  event.responseHeaders[name] = value
}
const KEY = '0f8f2a3c-1b2d-4e5f-8a9b-0c1d2e3f4a5b'

async function readFailure(work: Promise<unknown>): Promise<unknown> {
  try {
    await work
    return null
  }
  catch (error) {
    return error
  }
}

function buildEvent(options: { path?: string, token?: string, length?: string } = {}): FakeEvent {
  return {
    method: 'POST', path: options.path ?? '/_api/v1/gifts',
    headers: { [REQUEST_KEY_HEADER]: KEY, 'content-type': 'application/json', 'content-length': options.length ?? '20' },
    cookies: { ln_session: options.token ?? 'token-1' }, context: { auth: { sessionId: 'session-1', account: { id: 'account-1' } } },
    responseHeaders: {}, node: { res: { statusCode: 200 } },
  }
}

describe('16.13.1 a request key belongs to one operation of one session', () => {
  it('the same key sent to another route is refused instead of getting the other answer', async () => {
    forgetReplayOutcomes()
    await runWriteOnce(buildEvent() as never, async () => ({ id: 'gift' }))
    expect(await readFailure(runWriteOnce(buildEvent({ path: '/_api/v1/extra-gifts' }) as never, async () => ({ id: 'extra' }))) instanceof ConflictError).toBe(true)
  })

  it('the same key with another JSON body is refused', async () => {
    forgetReplayOutcomes()
    await runWriteOnce(buildEvent() as never, async () => ({ id: 'gift' }))
    expect(await readFailure(runWriteOnce(buildEvent({ length: '99' }) as never, async () => ({ id: 'other' }))) instanceof ConflictError).toBe(true)
  })

  it('a renewed token of the same session still gets the first answer, through any address of the API', async () => {
    forgetReplayOutcomes()
    let runs = 0
    const write = async () => ({ run: ++runs })
    await runWriteOnce(buildEvent() as never, write)
    const again = await runWriteOnce(buildEvent({ token: 'token-2', path: '/api/v1/gifts' }) as never, write)
    expect(again).toEqual({ run: 1 })
  })
})

describe('16.13.1 what a keyed write creates is created once, even when its answer failed', () => {
  it('derives the same random-looking id from the same owner, operation and key', () => {
    const event = buildEvent()
    const id = deriveCreatedId(event as never, 'account-1', 'gifts.create')
    expect(UUID_PATTERN.test(id)).toBe(true)
    expect(deriveCreatedId(event as never, 'account-1', 'gifts.create')).toBe(id)
    expect(deriveCreatedId(event as never, 'account-2', 'gifts.create')).not.toBe(id)
    expect(deriveCreatedId(event as never, 'account-1', 'finance.create')).not.toBe(id)
    const withoutKey = { ...event, headers: {} }
    expect(deriveCreatedId(withoutKey as never, 'account-1', 'gifts.create')).not.toBe(deriveCreatedId(withoutKey as never, 'account-1', 'gifts.create'))
  })

  it('a second try finds what the first one saved and creates nothing', async () => {
    const saved = new Set<string>()
    let creations = 0
    const readCreated = async () => {
      if (!saved.has('gift')) throw new NotFoundError()
      return 'gift'
    }
    const create = async () => {
      creations++
      saved.add('gift')
    }
    expect(await createOnce(readCreated, create)).toBe('gift')
    expect(await createOnce(readCreated, create)).toBe('gift')
    expect(creations).toBe(1)
  })
})

describe('16.13.1 one EXIF parser for the browser and the server', () => {
  function buildTiff(isLittleEndian: boolean): Uint8Array {
    const texts: [number, string][] = [[0x010F, 'Canon'], [0x0110, 'Canon EOS R6'], [0x0132, '2026:12:24 21:30:00']]
    const bytes = new Uint8Array(200)
    const view = new DataView(bytes.buffer)
    bytes.set(isLittleEndian ? [0x49, 0x49] : [0x4D, 0x4D], 0)
    view.setUint16(2, 42, isLittleEndian)
    view.setUint32(4, 8, isLittleEndian)
    view.setUint16(8, texts.length, isLittleEndian)
    let dataAt = 8 + 2 + texts.length * 12 + 4
    texts.forEach(([tag, value], index) => {
      const entry = 10 + index * 12
      view.setUint16(entry, tag, isLittleEndian)
      view.setUint16(entry + 2, 2, isLittleEndian)
      view.setUint32(entry + 4, value.length + 1, isLittleEndian)
      view.setUint32(entry + 8, dataAt, isLittleEndian)
      bytes.set([...value].map(char => char.charCodeAt(0)), dataAt)
      dataAt += value.length + 1
    })
    return bytes
  }

  it('reads the camera and the date in both byte orders', () => {
    for (const isLittleEndian of [true, false]) {
      expect(summarizeExifTexts(readExifTexts(buildTiff(isLittleEndian), 0))).toEqual({ takenAt: '2026:12:24 21:30:00', camera: 'Canon EOS R6' })
    }
  })

  it('refuses dates that do not exist instead of moving them', () => {
    expect(parseExifDateTime('2026:02:31 10:00:00')).toBeNull()
    expect(parseExifDateTime('2026:12:24 24:00:00')).toBeNull()
    expect(parseExifDateTime('2026:12:24 21:30:00')?.toISOString()).toBe('2026-12-24T21:30:00.000Z')
    expect(describeCamera('NIKON', 'D750 <b>')).toBe('NIKON D750 b')
  })

  it('stays inside the bytes when offsets point outside them', () => {
    const bytes = buildTiff(true)
    new DataView(bytes.buffer).setUint32(4, 5000, true)
    expect(readExifTexts(bytes, 0).size).toBe(0)
    expect(readExifTexts(bytes, 190).size).toBe(0)
  })
})

describe('16.13.1 the crop in pixels never leaves the photo', () => {
  it('rounds both edges and derives the width (half of 4001 px)', () => {
    const crop = measureCropPixels({ width: 4001, height: 3000 }, { ...createPhotoEdit(), crop: { x: 0.5, y: 0, width: 0.5, height: 1 } })
    expect(crop.left + crop.width).toBe(4001)
    expect(crop.height).toBe(3000)
  })
})
