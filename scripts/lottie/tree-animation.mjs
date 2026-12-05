import { COLORS, createAnimated, createAnimation, createEllipse, createLayer, createPath, createRect, createStar, createStatic, createStroke, fill, group, pop, trim } from './lottie-shapes.mjs'

/** The splash tree: "intro" (0–60) builds it, "loading" (60–120) loops seamlessly. */
export function buildTree() {
  // Phase "intro" 0–60: the tree builds itself from nothing. Phase "loading" 60–120: seamless loop (twinkle).
  const buildTier = (name, top, baseY, half, startFrame, color, shade) => createLayer(name, [
    group('shade', [createPath([[100, top + 6], [100 + half - 8, baseY - 4], [100, baseY - 10, 18, 0, -18, 0]], true), fill(shade, 55)]),
    group('body', [createPath([
      [100, top, -4, 0, 4, 0],
      [100 + half, baseY, 4, -4, -4, 4],
      [100 - half, baseY, 4, 4, -4, -4],
    ]), fill(color)]),
  ], {
    a: createStatic([100, baseY, 0]), p: createStatic([100, baseY, 0]),
    s: createAnimated([[startFrame, [0, 0, 100]], [startFrame + 10, [110, 110, 100], 'out'], [startFrame + 16, [100, 100, 100]]]),
  })
  const buildBauble = (left, top, color, startFrame, phase) => createLayer(`bauble ${left},${top}`, [
    group('shine', [createEllipse([left - 1.6, top - 1.8], [3, 3]), fill(COLORS.snow, 85)]),
    group('ball', [createEllipse([left, top], [10, 10]), fill(color)]),
  ], {
    a: createStatic([left, top, 0]), p: createStatic([left, top, 0]),
    s: pop(startFrame, startFrame + 6, startFrame + 10, 0, 130),
    o: createAnimated([[60, 100], [70 + phase, 45], [85 + phase, 100], [100 + phase, 50], [120, 100]], true),
  })
  return createAnimation('Christmas tree', 200, 200, 120, [
    createLayer('star', [
      group('star', [createStar([100, 34], 15, 6.5), fill(COLORS.gold), createStroke(COLORS.goldLight, 1.6)]),
    ], {
      a: createStatic([100, 34, 0]),
      o: createAnimated([[35, 0, 'linear'], [38, 100]], true),
      p: createAnimated([[36, [100, -24, 0], 'back'], [50, [100, 34, 0]]]),
      r: createAnimated([[36, -200, 'out'], [50, 0], [60, 0], [90, 14], [120, 0]], true),
      s: createAnimated([[36, [60, 60, 100], 'out'], [50, [100, 100, 100]], [60, [100, 100, 100]], [75, [118, 118, 100]], [90, [100, 100, 100]], [105, [116, 116, 100]], [120, [100, 100, 100]]]),
    }),
    createLayer('glow', [group('glow', [createEllipse([100, 34], [44, 44]), fill(COLORS.goldLight)])], {
      a: createStatic([100, 34, 0]), p: createStatic([100, 34, 0]),
      o: createAnimated([[44, 0], [52, 35], [60, 18], [75, 40], [90, 18], [105, 38], [120, 18]], true),
      s: createAnimated([[44, [40, 40, 100]], [52, [100, 100, 100]], [75, [118, 118, 100]], [90, [96, 96, 100]], [105, [116, 116, 100]], [120, [100, 100, 100]]]),
    }),
    buildBauble(86, 82, COLORS.berry, 42, 0),
    buildBauble(116, 76, COLORS.ice, 44, 6),
    buildBauble(76, 116, COLORS.gold, 46, 3),
    buildBauble(122, 112, COLORS.berry, 48, 9),
    buildBauble(94, 146, COLORS.ice, 50, 4),
    buildBauble(132, 148, COLORS.gold, 52, 8),
    buildBauble(66, 150, COLORS.berry, 54, 2),
    createLayer('garland', [
      group('garland', [
        createPath([[60, 98, 0, 0, 18, 8], [138, 92, -10, 8, 0, 0]], false),
        createPath([[50, 132, 0, 0, 22, 10], [150, 126, -12, 10, 0, 0]], false),
        createStroke(COLORS.goldLight, 2.4, 90),
        trim(createAnimated([[60, 0], [90, 0], [120, 0]], true), createAnimated([[34, 0, 'out'], [54, 100]], true)),
      ]),
    ]),
    buildTier('top', 38, 92, 34, 22, COLORS.pineTop, COLORS.pineDark),
    buildTier('middle', 62, 126, 48, 14, COLORS.pineLight, COLORS.pineDark),
    buildTier('bottom', 88, 162, 62, 6, COLORS.pine, COLORS.pineDark),
    createLayer('trunk', [group('trunk', [createRect([100, 170], [24, 22], 5), fill(COLORS.trunk)])], {
      a: createStatic([100, 181, 0]), p: createStatic([100, 181, 0]),
      s: createAnimated([[0, [100, 0, 100], 'out'], [10, [100, 100, 100]]]),
    }),
    createLayer('loading ring', [
      group('ring', [createEllipse([100, 104], [186, 186]), createStroke(COLORS.gold, 3, 70), trim(0, 16, createAnimated([[60, 0, 'linear'], [120, 360]], true))]),
      group('ring 2', [createEllipse([100, 104], [186, 186]), createStroke(COLORS.berry, 3, 55), trim(0, 8, createAnimated([[60, 180, 'linear'], [120, 540]], true))]),
    ], { o: createAnimated([[54, 0], [62, 100]], true) }),
    createLayer('ground', [group('snow', [createEllipse([100, 184], [150, 14]), fill(COLORS.snow, 55)])], {
      a: createStatic([100, 184, 0]), p: createStatic([100, 184, 0]),
      s: createAnimated([[0, [0, 100, 100], 'out'], [14, [100, 100, 100]]]),
    }),
  ], [{ cm: 'intro', tm: 0, dr: 60 }, { cm: 'loading', tm: 60, dr: 60 }])
}
