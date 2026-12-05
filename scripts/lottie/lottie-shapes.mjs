/**
 * Builders for Lottie (Bodymovin 5.x) JSON: colours, static/animated properties, shapes, layers and animations.
 * Property keys (`a`, `k`, `p`, `s`, `o`…) are the Lottie format's own names.
 */

/** "#rrggbb" → Lottie colour [r, g, b, a] with components in 0–1. */
const convertHexToColor = (hexColor) => {
  const packed = Number.parseInt(hexColor.replace('#', ''), 16)
  return [((packed >> 16) & 255) / 255, ((packed >> 8) & 255) / 255, (packed & 255) / 255, 1].map(component => Math.round(component * 1000) / 1000)
}
export const COLORS = {
  pineDark: convertHexToColor('#0f5e3d'), pine: convertHexToColor('#1f8a5b'), pineLight: convertHexToColor('#2fa877'), pineTop: convertHexToColor('#3cbf88'),
  gold: convertHexToColor('#f0c050'), goldLight: convertHexToColor('#ffe08a'), berry: convertHexToColor('#e2405a'), berryDark: convertHexToColor('#b3122e'),
  snow: convertHexToColor('#ffffff'), ice: convertHexToColor('#bfe6ff'), trunk: convertHexToColor('#7a4a2a'), ink: convertHexToColor('#16241d'),
}
/** Bezier easing handles (Lottie "o"/"i" keys) applied from a keyframe to the next. */
const EASE = {
  linear: { o: { x: [0], y: [0] }, i: { x: [1], y: [1] } },
  inOut: { o: { x: [0.42], y: [0] }, i: { x: [0.58], y: [1] } },
  out: { o: { x: [0.16], y: [1] }, i: { x: [0.3], y: [1] } },
  in: { o: { x: [0.55], y: [0] }, i: { x: [0.9], y: [0.4] } },
  back: { o: { x: [0.34], y: [1.56] }, i: { x: [0.64], y: [1] } },
}
const wrapInArray = value => (Array.isArray(value) ? value : [value])
/** Static property. */
export const createStatic = value => ({ a: 0, k: value })
/** Animated property: [[frame, value, ease?], …] (ease applies from that keyframe to the next). */
export const createAnimated = (frames, isScalar = !Array.isArray(frames[0][1])) => ({
  a: 1,
  k: frames.map(([frame, value, ease = 'inOut'], index) => (index === frames.length - 1
    ? { t: frame, s: isScalar ? [value] : wrapInArray(value) }
    : { t: frame, s: isScalar ? [value] : wrapInArray(value), ...EASE[ease] })),
})
const isAnimated = property => property.a !== undefined
export const createTransform = (options = {}) => ({
  ty: 'tr',
  p: options.p ?? createStatic([0, 0]),
  a: options.a ?? createStatic([0, 0]),
  s: options.s ?? createStatic([100, 100]),
  r: options.r ?? createStatic(0),
  o: options.o ?? createStatic(100),
  sk: createStatic(0),
  sa: createStatic(0),
  nm: 'Transform',
})
export const group = (name, items, transform) => ({ ty: 'gr', nm: name, it: [...items, createTransform(transform)] })
export const createRect = (position, size, roundness = 0) => ({ ty: 'rc', d: 1, p: createStatic(position), s: createStatic(size), r: createStatic(roundness) })
export const createEllipse = (position, size) => ({ ty: 'el', d: 1, p: position.a ? position : createStatic(position), s: size.a ? size : createStatic(size) })
export const createStar = (position, outerRadius, innerRadius, points = 5) => ({
  ty: 'sr', sy: 1, d: 1, p: createStatic(position), pt: createStatic(points), r: createStatic(0),
  or: createStatic(outerRadius), ir: createStatic(innerRadius), os: createStatic(0), is: createStatic(0),
})
/** Closed or open path from points with optional rounded handles: [[x, y, inX, inY, outX, outY], …]. */
export const createPath = (points, isClosed = true) => ({
  ty: 'sh',
  ks: createStatic({
    c: isClosed,
    v: points.map(point => [point[0], point[1]]),
    i: points.map(point => [point[2] ?? 0, point[3] ?? 0]),
    o: points.map(point => [point[4] ?? 0, point[5] ?? 0]),
  }),
})
const readPercent = opacity => (typeof opacity === 'object' ? opacity : createStatic(opacity))
export const fill = (color, opacity = 100) => ({ ty: 'fl', c: color.a ? color : createStatic(color), o: readPercent(opacity), r: 1 })
export const createStroke = (color, width, opacity = 100) => ({ ty: 'st', c: createStatic(color), o: readPercent(opacity), w: readPercent(width), lc: 2, lj: 2, ml: 4 })
export const trim = (start, end, offset = createStatic(0)) => ({
  ty: 'tm', s: isAnimated(start) ? start : createStatic(start), e: isAnimated(end) ? end : createStatic(end), o: offset, m: 1,
})
let layerIndex = 0
export const createLayer = (name, shapes, transform = {}, extra = {}) => ({
  ddd: 0,
  ind: ++layerIndex,
  ty: 4,
  nm: name,
  sr: 1,
  ks: {
    o: transform.o ?? createStatic(100),
    r: transform.r ?? createStatic(0),
    p: transform.p ?? createStatic([0, 0, 0]),
    a: transform.a ?? createStatic([0, 0, 0]),
    s: transform.s ?? createStatic([100, 100, 100]),
  },
  ao: 0,
  shapes,
  ip: 0,
  op: extra.op ?? 9999,
  st: 0,
  bm: 0,
  ...extra,
})
export const createAnimation = (name, width, height, lastFrame, layers, markers = [], frameRate = 30) => {
  const animation = {
    v: '5.7.4', fr: frameRate, ip: 0, op: lastFrame, w: width, h: height, nm: name, ddd: 0, assets: [],
    layers: layers.map(layer => ({ ...layer, op: Math.min(layer.op, lastFrame) })), markers,
  }
  layerIndex = 0
  return animation
}
export const pop = (startFrame, peakFrame, endFrame, from = 0, over = 112) => createAnimated([
  [startFrame, [from, from, 100]], [peakFrame, [over, over, 100], 'out'], [endFrame, [100, 100, 100]],
])
