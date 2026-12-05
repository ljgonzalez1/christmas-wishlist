import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { chooseInk, DARK_INK, isYellowish, LIGHT_INK, measureContrast, turnGoldToRed } from '../../server/modules/card-art/card-colors'
import { composeBrandCard, composeGenericCard } from '../../server/modules/card-art/card-composer'
import { MAX_NAME_LENGTH, truncateName } from '../../server/modules/card-art/card-logo-layer'
import { CARD_GRADIENTS, CARD_LAYERS } from '../../server/modules/card-art/card-template'
import { parseSvg, selectById } from '../../server/modules/card-art/svg-document'

/** A transparent PNG with a solid disc in the middle: a usable logo. */
async function makeLogo(color = '#d81b60'): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><circle cx="100" cy="100" r="70" fill="${color}"/></svg>`
  return await sharp(Buffer.from(svg)).png().toBuffer()
}

function isReddish(hex: string): boolean {
  const value = Number.parseInt(hex.slice(1), 16)
  const [red, green, blue] = [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff]
  return red > green * 1.4 && red > blue * 1.2
}

describe('gift card colors', () => {
  it('tells yellow and gold apart from other colors', () => {
    expect(isYellowish('#f5c400')).toBe(true)
    expect(isYellowish('#ffd54f')).toBe(true)
    expect(isYellowish('#3b2372')).toBe(false)
    expect(isYellowish('#1565c0')).toBe(false)
    expect(isYellowish('#ff6f00')).toBe(false)
  })

  it('turns every gold tone of the ribbon into a red one', () => {
    for (const gold of ['#f6e27a', '#d4a52c', '#8a6514', '#fff3b0']) expect(isReddish(turnGoldToRed(gold))).toBe(true)
  })

  it('always picks an ink that reads on the card', () => {
    expect(chooseInk('#ffd400', [], 4.5)).toBe(DARK_INK)
    expect(chooseInk('#1a237e', [], 4.5)).toBe(LIGHT_INK)
    expect(chooseInk('#ffffff', ['#ffeb3b', '#0d47a1'], 4.5)).toBe('#0d47a1')
    // Every background reaches the readable contrast with some ink (mid-tones take pure black or white)
    for (const background of ['#e53935', '#00897b', '#fdd835', '#212121', '#90caf9', '#7b1fa2']) expect(measureContrast(chooseInk(background, [], 4.5), background)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('company names on the card', () => {
  it('keeps at most 15 characters', () => {
    expect(truncateName('Falabella')).toBe('Falabella')
    expect(truncateName('  Paris  ')).toBe('Paris')
    const long = truncateName('Supermercados Líder Express')
    expect([...long].length).toBeLessThanOrEqual(MAX_NAME_LENGTH)
    expect([...truncateName('Supermercadosss Líder')]).toHaveLength(MAX_NAME_LENGTH)
    expect(long.endsWith('…')).toBe(true)
  })
})

describe('drawing the gift card', () => {
  it('draws the generic card without the template logo, keeping shadows, reflections and the ribbon', async () => {
    const tree = parseSvg(await composeGenericCard())
    expect(selectById(tree, CARD_LAYERS.logo).length).toBe(0)
    for (const kept of [CARD_LAYERS.shadows, CARD_LAYERS.reflection, CARD_LAYERS.ribbon, CARD_LAYERS.base]) expect(selectById(tree, kept).length).toBe(1)
    expect(tree('text').length).toBe(0)
  }, 60_000)

  it('with only a name: no emblem, the name replaces the logotype', async () => {
    const tree = parseSvg(await composeBrandCard({ name: 'Falabella', logo: null, baseColor: '#2e7d32', palette: ['#a5d6a7'] }))
    expect(selectById(tree, CARD_LAYERS.emblem).length).toBe(0)
    expect(selectById(tree, CARD_LAYERS.logotype).find('path').length).toBe(2)
    expect(selectById(tree, CARD_LAYERS.face).attr('fill')).toBe('#2e7d32')
  }, 60_000)

  it('with only a logo: the emblem is the logo and the logotype goes', async () => {
    const tree = parseSvg(await composeBrandCard({ name: null, logo: await makeLogo(), baseColor: '#d81b60', palette: [] }))
    expect(selectById(tree, CARD_LAYERS.emblem).find('image').length).toBe(1)
    expect(selectById(tree, CARD_LAYERS.logotype).length).toBe(0)
  }, 60_000)

  it('with nothing found: the whole logo layer goes and the original colors stay', async () => {
    const tree = parseSvg(await composeBrandCard({ name: null, logo: null, baseColor: null, palette: [] }))
    expect(selectById(tree, CARD_LAYERS.logo).length).toBe(0)
    expect(selectById(tree, CARD_LAYERS.face).attr('fill')).toBe('#3b2372')
  }, 60_000)

  it('turns the ribbon red on a yellow card', async () => {
    const tree = parseSvg(await composeBrandCard({ name: 'Sodimac', logo: null, baseColor: '#f9c300', palette: [] }))
    const stops = CARD_GRADIENTS.ribbon.flatMap(id => selectById(tree, id).find('stop').toArray().map(stop => tree(stop).attr('stop-color') ?? ''))
    expect(stops.length).toBeGreaterThan(0)
    expect(stops.every(isReddish)).toBe(true)
  }, 60_000)

  it('never lets the art layer go above 50% opacity', async () => {
    const tree = parseSvg(await composeBrandCard({ name: 'Ripley', logo: null, baseColor: '#5e2b97', palette: ['#ff6600', '#00aaff'] }))
    const art = selectById(tree, CARD_LAYERS.art)
    if (art.length) expect(Number(art.attr('opacity') ?? 1)).toBeLessThanOrEqual(0.5)
  }, 60_000)
})
