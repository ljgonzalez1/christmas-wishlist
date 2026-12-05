/** Small UI animations: loader, success, error, gift, bell, menu, snowflake and heart. */
import { COLORS, createAnimated, createAnimation, createEllipse, createLayer, createPath, createRect, createStar, createStatic, createStroke, fill, group, pop, trim } from './lottie-shapes.mjs'

export function buildLoader() {
  return createAnimation('Loading bauble', 96, 96, 60, [
    createLayer('arc', [
      group('arc', [createEllipse([48, 48], [84, 84]), createStroke(COLORS.berry, 5), trim(0, 26, createAnimated([[0, 0, 'linear'], [60, 360]], true))]),
      group('arc 2', [createEllipse([48, 48], [84, 84]), createStroke(COLORS.gold, 5), trim(0, 12, createAnimated([[0, 180, 'linear'], [60, 540]], true))]),
    ]),
    createLayer('bauble', [
      group('shine', [createEllipse([41, 50], [8, 8]), fill(COLORS.snow, 80)]),
      group('ball', [createEllipse([48, 56], [34, 34]), fill(COLORS.berry)]),
      group('band', [createRect([48, 56], [34, 5], 2), fill(COLORS.gold, 85)]),
      group('cap', [createRect([48, 37], [12, 7], 2), fill(COLORS.gold)]),
      group('hook', [createEllipse([48, 30], [7, 7]), createStroke(COLORS.gold, 2)]),
    ], { a: createStatic([48, 26, 0]), p: createStatic([48, 26, 0]), r: createAnimated([[0, -14], [30, 14], [60, -14]], true) }),
  ], [{ cm: 'loop', tm: 0, dr: 60 }])
}

export function buildSuccess() {
  const buildRay = (angle, index) => {
    const radians = angle * Math.PI / 180
    const innerX = 48 + Math.cos(radians) * 36
    const innerY = 48 + Math.sin(radians) * 36
    const outerX = 48 + Math.cos(radians) * 46
    const outerY = 48 + Math.sin(radians) * 46
    return group(`ray ${index}`, [createPath([[innerX, innerY], [outerX, outerY]], false), createStroke(index % 2 ? COLORS.gold : COLORS.pineLight, 3), trim(createAnimated([[18, 0, 'out'], [32, 100]], true), createAnimated([[16, 0, 'out'], [26, 100]], true))])
  }
  return createAnimation('Success', 96, 96, 40, [
    createLayer('check', [group('check', [createPath([[29, 49], [42, 62], [68, 35]], false), createStroke(COLORS.pine, 7), trim(0, createAnimated([[12, 0, 'out'], [26, 100]], true))])]),
    createLayer('rays', [0, 45, 90, 135, 180, 225, 270, 315].map(buildRay)),
    createLayer('ring', [group('ring', [createEllipse([48, 48], [64, 64]), createStroke(COLORS.pine, 5), trim(0, createAnimated([[0, 0, 'out'], [16, 100]], true))])]),
    createLayer('disc', [group('disc', [createEllipse([48, 48], [64, 64]), fill(COLORS.pineLight, 18)])], { a: createStatic([48, 48, 0]), p: createStatic([48, 48, 0]), s: pop(8, 16, 22, 0, 110) }),
  ])
}

export function buildError() {
  return createAnimation('Error', 96, 96, 40, [
    createLayer('cross', [
      group('a', [createPath([[36, 36], [60, 60]], false), createStroke(COLORS.berry, 7), trim(0, createAnimated([[12, 0, 'out'], [22, 100]], true))]),
      group('b', [createPath([[60, 36], [36, 60]], false), createStroke(COLORS.berry, 7), trim(0, createAnimated([[16, 0, 'out'], [26, 100]], true))]),
      group('ring', [createEllipse([48, 48], [64, 64]), createStroke(COLORS.berry, 5), trim(0, createAnimated([[0, 0, 'out'], [14, 100]], true))]),
    ], { p: createAnimated([[24, [0, 0, 0]], [27, [-4, 0, 0]], [30, [4, 0, 0]], [33, [-2, 0, 0]], [36, [0, 0, 0]]]) }),
  ])
}

export function buildGift() {
  return createAnimation('Gift', 96, 96, 60, [
    createLayer('star', [group('star', [createStar([48, 50], 9, 4), fill(COLORS.gold)])], {
      a: createStatic([48, 50, 0]),
      p: createAnimated([[16, [48, 50, 0], 'out'], [30, [48, 12, 0]]]),
      s: createAnimated([[16, [0, 0, 100], 'out'], [26, [120, 120, 100]], [30, [100, 100, 100]]]),
      r: createAnimated([[16, 0, 'out'], [34, 144]], true),
      o: createAnimated([[16, 0], [18, 100], [40, 100], [50, 0]], true),
    }),
    createLayer('lid', [
      group('bow', [createEllipse([41, 31], [12, 8]), createEllipse([55, 31], [12, 8]), fill(COLORS.goldLight)]),
      group('lid ribbon', [createRect([48, 40], [10, 14]), fill(COLORS.gold)]),
      group('lid', [createRect([48, 40], [62, 14], 3), fill(COLORS.berryDark)]),
    ], {
      a: createStatic([48, 47, 0]),
      p: createAnimated([[10, [48, 47, 0], 'out'], [18, [48, 30, 0]], [36, [48, 30, 0], 'in'], [46, [48, 47, 0]]]),
      r: createAnimated([[10, 0, 'out'], [18, -14], [36, -14, 'in'], [46, 0]], true),
    }),
    createLayer('box', [
      group('ribbon', [createRect([48, 66], [10, 36]), fill(COLORS.gold)]),
      group('box', [createRect([48, 66], [54, 36], 3), fill(COLORS.berry)]),
    ], { a: createStatic([48, 84, 0]), p: createStatic([48, 84, 0]), s: createAnimated([[0, [100, 100, 100], 'out'], [8, [108, 90, 100]], [14, [100, 100, 100]], [44, [100, 100, 100]], [50, [104, 94, 100]], [56, [100, 100, 100]]]) }),
  ])
}

export function buildBell() {
  return createAnimation('Bell', 96, 96, 48, [
    createLayer('waves', [
      group('left', [createPath([[22, 34, 0, 0, -6, 10], [22, 58, -6, -10, 0, 0]], false), createStroke(COLORS.gold, 3)]),
      group('right', [createPath([[74, 34, 0, 0, 6, 10], [74, 58, 6, -10, 0, 0]], false), createStroke(COLORS.gold, 3)]),
    ], { o: createAnimated([[4, 0], [10, 100], [30, 100], [40, 0]], true) }),
    createLayer('bell', [
      group('clapper', [createEllipse([48, 72], [10, 10]), fill(COLORS.goldLight)]),
      group('rim', [createRect([48, 64], [52, 7], 3.5), fill(COLORS.gold)]),
      group('body', [createPath([[48, 22, -14, 0, 14, 0], [68, 48, 0, -10, 0, 8], [74, 62], [22, 62], [28, 48, 0, 8, 0, -10]]), fill(COLORS.gold)]),
      group('top', [createEllipse([48, 19], [8, 8]), fill(COLORS.gold)]),
    ], { a: createStatic([48, 16, 0]), p: createStatic([48, 16, 0]), r: createAnimated([[0, 0], [6, -18], [14, 16], [22, -10], [30, 6], [38, 0]], true) }),
  ])
}

export function buildMenu() {
  const buildBar = (name, top, transform) => createLayer(name, [group(name, [createRect([24, top], [28, 4], 2), fill(COLORS.ink)])], transform)
  return createAnimation('Menu', 48, 48, 20, [
    buildBar('top', 15, { a: createStatic([24, 15, 0]), p: createAnimated([[0, [24, 15, 0]], [20, [24, 24, 0]]]), r: createAnimated([[0, 0], [20, 45]], true) }),
    buildBar('middle', 24, { a: createStatic([24, 24, 0]), p: createStatic([24, 24, 0]), s: createAnimated([[0, [100, 100, 100]], [12, [0, 100, 100]]]), o: createAnimated([[0, 100], [10, 0]], true) }),
    buildBar('bottom', 33, { a: createStatic([24, 33, 0]), p: createAnimated([[0, [24, 33, 0]], [20, [24, 24, 0]]]), r: createAnimated([[0, 0], [20, -45]], true) }),
  ], [{ cm: 'open', tm: 0, dr: 20 }])
}

export function buildSnowflake() {
  const buildArm = angle => group(`arm ${angle}`, [
    createPath([[32, 32], [32, 8]], false),
    createPath([[32, 15], [26, 10]], false),
    createPath([[32, 15], [38, 10]], false),
    createPath([[32, 22], [27, 18]], false),
    createPath([[32, 22], [37, 18]], false),
    createStroke(COLORS.ice, 2.6),
  ], { a: createStatic([32, 32]), p: createStatic([32, 32]), r: createStatic(angle) })
  return createAnimation('Snowflake', 64, 64, 90, [
    createLayer('flake', [0, 60, 120, 180, 240, 300].map(buildArm), {
      a: createStatic([32, 32, 0]), p: createStatic([32, 32, 0]),
      r: createAnimated([[0, 0, 'linear'], [90, 60]], true),
      s: createAnimated([[0, [100, 100, 100]], [45, [88, 88, 100]], [90, [100, 100, 100]]]),
    }),
  ], [{ cm: 'loop', tm: 0, dr: 90 }])
}

export function buildHeart() {
  return createAnimation('Heart', 96, 96, 36, [
    createLayer('heart', [group('heart', [createPath([
      [48, 74, 0, 0, 0, 0],
      [20, 44, 6, 12, -8, -16],
      [48, 30, -14, -14, 14, -14],
      [76, 44, 8, -16, -6, 12],
    ]), fill(COLORS.berry)])], { a: createStatic([48, 52, 0]), p: createStatic([48, 52, 0]), s: createAnimated([[0, [0, 0, 100], 'back'], [12, [118, 118, 100], 'inOut'], [20, [94, 94, 100]], [28, [104, 104, 100]], [36, [100, 100, 100]]]) }),
    createLayer('ring', [group('ring', [createEllipse([48, 52], [70, 70]), createStroke(COLORS.berry, 3, 60), trim(0, 100)])], {
      a: createStatic([48, 52, 0]), p: createStatic([48, 52, 0]),
      s: createAnimated([[6, [40, 40, 100], 'out'], [24, [130, 130, 100]]]),
      o: createAnimated([[6, 0], [10, 100], [24, 0]], true),
    }),
  ])
}
