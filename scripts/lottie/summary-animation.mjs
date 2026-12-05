/**
 * The summary page's own animation (16.10.0): a pine clipboard pops in, its sheet unrolls, the gold clip drops on
 * it, three rows draw themselves and each one gets its berry tick, then a gold star lands on the corner. The "intro"
 * marker plays once; "loop" keeps the star twinkling with two sparkles.
 */
import { COLORS, createAnimated, createAnimation, createEllipse, createLayer, createPath, createRect, createStar, createStatic, createStroke, fill, group, pop, trim } from './lottie-shapes.mjs'

const SIZE = 120
const INTRO_END = 60
const LAST_FRAME = 120
const ROWS = [46, 66, 86]
const ROW_STEP = 8

/** Frames of each row, one after the other. */
const findRowStart = (first, index) => first + index * ROW_STEP

const buildBoxes = () => ROWS.map((top, index) => group(`box ${index + 1}`, [
  createRect([36, top], [11, 11], 2.5),
  createStroke(COLORS.pine, 2.4),
  trim(0, createAnimated([[findRowStart(14, index), 0, 'out'], [findRowStart(22, index), 100]], true)),
]))

const buildLines = () => ROWS.map((top, index) => group(`line ${index + 1}`, [
  createPath([[47, top], [index === 2 ? 74 : 86, top]], false),
  createStroke(COLORS.ink, 3.6, 32),
  trim(0, createAnimated([[findRowStart(18, index), 0, 'out'], [findRowStart(28, index), 100]], true)),
]))

const buildTicks = () => ROWS.map((top, index) => group(`tick ${index + 1}`, [
  createPath([[32, top - 0.5], [35.5, top + 3.5], [42, top - 6]], false),
  createStroke(COLORS.berry, 3.6),
  trim(0, createAnimated([[findRowStart(28, index), 0, 'out'], [findRowStart(35, index), 100]], true)),
]))

const animateTwinkle = () => createAnimated([
  [44, [0, 0, 100], 'out'], [54, [125, 125, 100]], [INTRO_END, [100, 100, 100]],
  [75, [82, 82, 100]], [90, [108, 108, 100]], [105, [82, 82, 100]], [LAST_FRAME, [100, 100, 100]],
])

export function buildSummary() {
  return createAnimation('Summary', SIZE, SIZE, LAST_FRAME, [
    createLayer('star', [group('star', [createStar([94, 30], 10, 4.5), fill(COLORS.gold)])], {
      a: createStatic([94, 30, 0]), p: createStatic([94, 30, 0]), s: animateTwinkle(),
      r: createAnimated([[44, 0, 'out'], [INTRO_END, 72], [90, 108], [LAST_FRAME, 144]], true),
    }),
    createLayer('sparkles', [
      group('sparkle 1', [createEllipse([104, 48], [4.5, 4.5]), fill(COLORS.goldLight)]),
      group('sparkle 2', [createEllipse([82, 16], [3.5, 3.5]), fill(COLORS.goldLight)]),
    ], { o: createAnimated([[INTRO_END, 0], [70, 100], [82, 0], [95, 0], [105, 100], [118, 0]], true) }),
    createLayer('ticks', buildTicks()),
    createLayer('lines', buildLines()),
    createLayer('boxes', buildBoxes()),
    createLayer('clip', [
      group('hole', [createEllipse([60, 19], [8, 5]), fill(COLORS.pineDark)]),
      group('clip', [createRect([60, 22], [32, 13], 4.5), fill(COLORS.gold)]),
    ], {
      a: createStatic([60, 22, 0]),
      p: createAnimated([[6, [60, 4, 0], 'out'], [16, [60, 22, 0]]]),
      o: createAnimated([[6, 0], [9, 100]], true),
    }),
    createLayer('sheet', [group('sheet', [createRect([60, 68], [60, 76], 4), fill(COLORS.snow)])], {
      a: createStatic([60, 30, 0]), p: createStatic([60, 30, 0]),
      s: createAnimated([[4, [100, 0, 100], 'out'], [16, [100, 100, 100]]]),
    }),
    createLayer('board', [
      group('edge', [createRect([60, 66], [74, 94], 9), fill(COLORS.pineDark)]),
      group('board', [createRect([60, 64], [74, 94], 9), fill(COLORS.pine)]),
    ], { a: createStatic([60, 110, 0]), p: createStatic([60, 110, 0]), s: pop(0, 10, 16, 0, 106) }),
  ], [{ cm: 'intro', tm: 0, dr: INTRO_END }, { cm: 'loop', tm: INTRO_END, dr: LAST_FRAME - INTRO_END }])
}
