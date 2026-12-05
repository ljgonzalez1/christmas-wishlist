import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createRequestKey, isRequestKey, REQUEST_KEY_HEADER } from '../../shared/http/request-key'
import { setStructureSchema } from '../../shared/validation/gift-sets'
import { forgetReplayOutcomes, runWriteOnce } from '../../server/core/http/request-replay'
import {
  buildStructure, listDraftPartGifts, moveDraftAlternative, moveDraftGift, removeDraftGifts, type DraftPart,
} from '../../app/utils/gift-set-draft'

/** 16.10.3: a gift (or photo, reservation…) is never created twice; combined gifts: take out, reorder choices. */
const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

interface FakeEvent {
  method: string
  headers: Record<string, string>
  cookies: Record<string, string>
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

function buildFakeEvent(key: string | null, session = 'session-a'): FakeEvent {
  return {
    method: 'POST', headers: key ? { [REQUEST_KEY_HEADER]: key } : {}, cookies: { ln_session: session }, responseHeaders: {}, node: { res: { statusCode: 200 } },
  }
}

describe('a write sent twice is applied once', () => {
  it('gives every write a random key', () => {
    const key = createRequestKey()
    expect(isRequestKey(key)).toBe(true)
    expect(createRequestKey()).not.toBe(key)
    expect(isRequestKey('not-a-key')).toBe(false)
    expect(isRequestKey(undefined)).toBe(false)
  })

  it('answers a repeated request with the first answer, without doing it again', async () => {
    forgetReplayOutcomes()
    let created = 0
    const create = (event: FakeEvent) => runWriteOnce(event as never, async () => {
      created++
      await new Promise(resolve => setTimeout(resolve, 20))
      event.node.res.statusCode = 201
      return { id: `gift-${created}` }
    })
    const key = createRequestKey()
    const first = buildFakeEvent(key)
    const again = buildFakeEvent(key)
    const [one, two] = await Promise.all([create(first), create(again)])
    expect(created).toBe(1)
    expect(two).toEqual(one)
    expect(again.node.res.statusCode).toBe(201)
    expect(again.responseHeaders['x-ln-replayed']).toBe('1')
    const later = buildFakeEvent(key)
    expect(await create(later)).toEqual(one)
    expect(created).toBe(1)
  })

  it('never shares an answer with another session, and a write without a key runs every time', async () => {
    forgetReplayOutcomes()
    let created = 0
    const create = (event: FakeEvent) => runWriteOnce(event as never, async () => ({ id: ++created }))
    const key = createRequestKey()
    await create(buildFakeEvent(key, 'session-a'))
    await create(buildFakeEvent(key, 'session-b'))
    await create(buildFakeEvent(null))
    await create(buildFakeEvent(null))
    expect(created).toBe(4)
  })

  it('a write that failed is tried for real the next time', async () => {
    forgetReplayOutcomes()
    let attempts = 0
    const key = createRequestKey()
    const create = (event: FakeEvent) => runWriteOnce(event as never, async () => {
      attempts++
      if (attempts === 1) throw new Error('database down')
      return { ok: true }
    })
    await expect(create(buildFakeEvent(key))).rejects.toThrow('database down')
    expect(await create(buildFakeEvent(key))).toEqual({ ok: true })
    expect(attempts).toBe(2)
  })

  it('the browser sends the key with every write, the same for every address; creating endpoints use it', () => {
    const client = read('app/services/api/api-client.ts')
    expect(client).toContain('const requestKey = method === \'GET\' ? undefined : rawPayload.requestKey ?? createRequestKey()')
    expect(client).toContain('headers[REQUEST_KEY_HEADER] = payload.requestKey')
    expect(read('server/middleware/01.cors.ts')).toContain('x-ln-request-key')
    for (const route of ['gifts/index.post.ts', 'gifts/[id]/photos.post.ts', 'extra-gifts/index.post.ts', 'gifts/[id]/reservation.post.ts', 'gift-groups/[id]/set-claim.post.ts']) {
      expect(read(`server/api/v1/${route}`)).toContain('}, { once: true })')
    }
  })

  it('the gift form sends once from the first click and keeps the key of the same gift on a retry', () => {
    const form = read('app/composables/gift-form.ts')
    expect(form).toContain('if (isSubmitting || isSaving.value) return')
    expect(form).toContain('readCreationKey(request, main)')
  })
})

describe('combined gifts: take out and reorder', () => {
  const draft: DraftPart[] = [
    { key: 'p1', label: '', pickMin: 1, pickMax: 3, alternatives: [
      { key: 'a', units: 1, giftIds: ['ga'] }, { key: 'b', units: 1, giftIds: ['gb'] }, { key: 'c', units: 2, giftIds: ['gc', 'gd'] },
    ] },
    { key: 'p2', label: 'Minas', pickMin: 1, pickMax: 1, alternatives: [{ key: 'm', units: 1, giftIds: ['gm'] }] },
  ]

  it('reorders the choices of a part and the elements sharing one', () => {
    expect(moveDraftAlternative(draft, 'p1', 2, -1)[0]!.alternatives.map(alternative => alternative.key)).toEqual(['a', 'c', 'b'])
    expect(moveDraftAlternative(draft, 'p1', 0, -1)[0]!.alternatives.map(alternative => alternative.key)).toEqual(['a', 'b', 'c'])
    expect(moveDraftGift(draft, 'c', 1, -1)[0]!.alternatives[2]!.giftIds).toEqual(['gd', 'gc'])
    expect(draft[0]!.alternatives.map(alternative => alternative.key)).toEqual(['a', 'b', 'c'])
  })

  it('takes elements out (a choice or a whole part left empty goes too) and never asks for more than is left', () => {
    const fewer = removeDraftGifts(draft, ['gb'])
    expect(fewer[0]!.alternatives.map(alternative => alternative.key)).toEqual(['a', 'c'])
    expect(fewer[0]!.pickMax).toBe(2)
    const noMinas = removeDraftGifts(draft, listDraftPartGifts(draft[1]!))
    expect(noMinas).toHaveLength(1)
    const structure = buildStructure(fewer, ['gb'])
    expect(structure.removedGiftIds).toEqual(['gb'])
    expect(setStructureSchema.parse({ kind: 'set', parts: [] }).removedGiftIds).toEqual([])
  })

  it('the server deletes what was taken out only while nobody gives the set', () => {
    const service = read('server/modules/gift-groups/gift-set-service.ts')
    expect(service).toContain('if (removed.length && isGiven) throw new ConflictError(\'errors.setGiven\')')
    expect(service).toContain('assertPartsValid(input.parts, remaining)')
    expect(read('app/components/gift/sets/GiftSetEditorChoice.vue')).toContain('emit(\'moveChoice\', step)')
    expect(read('app/components/gift/sets/GiftSetParts.vue')).toContain('emit(\'remove\', element)')
  })
})
