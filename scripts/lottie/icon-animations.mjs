/**
 * Button and navigation icons as tiny Lottie animations (48×48, stroke only, painted with the text colour by
 * <LottieIcon>). Frame 0 is the resting icon; the animation plays once when the button is clicked or tapped.
 */
import { COLORS, createAnimated, createAnimation, createEllipse, createLayer, createPath, createRect, createStatic, createStroke, group, trim } from './lottie-shapes.mjs'

const INK = COLORS.ink
const STROKE = 3.5
const LAST_FRAME = 24
const CENTER = [24, 24, 0]

const drawLine = (name, points, isClosed = false) => group(name, [createPath(points, isClosed), createStroke(INK, STROKE)])
const drawRing = (name, position, size) => group(name, [createEllipse(position, size), createStroke(INK, STROKE)])
const drawBox = (name, position, size, roundness = 3) => group(name, [createRect(position, size, roundness), createStroke(INK, STROKE)])

/** A quick press: shrink, overshoot, settle. */
const animatePress = () => createAnimated([[0, [100, 100, 100]], [5, [82, 82, 100], 'out'], [13, [112, 112, 100], 'out'], [24, [100, 100, 100]]])
/** Around the centre: a full turn, a wiggle… */
const animateSpin = degrees => createAnimated([[0, 0, 'inOut'], [LAST_FRAME, degrees]], true)
const animateWiggle = () => createAnimated([[0, 0], [5, -14], [11, 12], [17, -6], [24, 0]], true)
const animateNudge = (dx, dy) => createAnimated([[0, CENTER], [8, [24 + dx, 24 + dy, 0], 'out'], [24, CENTER]])

const buildCenteredTransform = extra => ({ a: createStatic(CENTER), p: createStatic(CENTER), ...extra })
const buildIcon = (name, shapes, transform) => createAnimation(name, 48, 48, LAST_FRAME, [createLayer(name, shapes, buildCenteredTransform(transform))])

const buildGearTeeth = () => [0, 45, 90, 135, 180, 225, 270, 315].map((angle) => {
  const radians = angle * Math.PI / 180
  const inner = [24 + Math.cos(radians) * 13, 24 + Math.sin(radians) * 13]
  const outer = [24 + Math.cos(radians) * 17.5, 24 + Math.sin(radians) * 17.5]
  return group(`tooth ${angle}`, [createPath([inner, outer], false), createStroke(INK, 5.5)])
})

export const ICON_ANIMATIONS = {
  gear: () => buildIcon('gear', [drawRing('hub', [24, 24], [10, 10]), drawRing('wheel', [24, 24], [24, 24]), ...buildGearTeeth()], { r: animateSpin(90) }),
  home: () => buildIcon('home', [drawLine('roof', [[8, 23], [24, 9], [40, 23]]), drawLine('walls', [[13, 20], [13, 39], [35, 39], [35, 20]]), drawBox('door', [24, 33], [7, 12], 1.5)], { s: animatePress() }),
  search: () => buildIcon('search', [drawRing('lens', [21, 21], [20, 20]), drawLine('handle', [[29, 29], [39, 39]])], { r: animateWiggle() }),
  gift: () => buildIcon('gift', [drawBox('box', [24, 30], [28, 18], 2), drawBox('lid', [24, 18], [32, 7], 2), drawLine('ribbon', [[24, 15], [24, 39]]),
    drawLine('bow left', [[24, 14], [16, 8, 0, 0, -3, 4], [18, 14, -4, 0, 0, 0], [24, 14]]), drawLine('bow right', [[24, 14], [32, 8, 0, 0, 3, 4], [30, 14, 4, 0, 0, 0], [24, 14]])], { r: animateWiggle() }),
  bag: () => buildIcon('bag', [drawLine('bag', [[10, 17], [38, 17], [36, 40], [12, 40]], true), drawLine('handle', [[18, 17], [18, 12, 0, 0, 0, -6], [30, 12, 0, -6, 0, 0], [30, 17]])], { p: animateNudge(0, -4), s: animatePress() }),
  chart: () => createAnimation('chart', 48, 48, LAST_FRAME, [createLayer('chart', [
    drawLine('axis', [[8, 8], [8, 40], [40, 40]]),
    group('bar 1', [createPath([[16, 40], [16, 30]], false), createStroke(INK, 5), trim(0, createAnimated([[0, 100], [6, 20], [14, 100]], true))]),
    group('bar 2', [createPath([[25, 40], [25, 20]], false), createStroke(INK, 5), trim(0, createAnimated([[2, 100], [8, 20], [17, 100]], true))]),
    group('bar 3', [createPath([[34, 40], [34, 13]], false), createStroke(INK, 5), trim(0, createAnimated([[4, 100], [10, 20], [20, 100]], true))]),
  ])]),
  users: () => buildIcon('users', [drawRing('head', [19, 17], [12, 12]), drawLine('body', [[8, 39], [8, 35, 0, 0, 0, -7], [30, 35, 0, -7, 0, 0], [30, 39]]),
    drawRing('head 2', [33, 19], [9, 9]), drawLine('body 2', [[34, 28], [41, 34, 4, 0, 0, 0], [41, 39]])], { s: animatePress() }),
  tag: () => buildIcon('tag', [drawLine('tag', [[8, 8], [24, 8], [40, 24], [24, 40], [8, 24]], true), drawRing('hole', [16, 16], [5, 5])], { r: animateWiggle() }),
  mail: () => buildIcon('mail', [drawBox('envelope', [24, 25], [32, 22], 3), drawLine('flap', [[9, 16], [24, 27], [39, 16]])], { p: animateNudge(4, -3) }),
  lock: () => buildIcon('lock', [drawBox('body', [24, 31], [26, 18], 3), drawLine('shackle', [[17, 22], [17, 15, 0, 0, 0, -9], [31, 15, 0, -9, 0, 0], [31, 22]])], { r: animateWiggle() }),
  coin: () => buildIcon('coin', [drawRing('coin', [24, 24], [30, 30]), drawLine('sign', [[29, 17], [21, 17, 0, 0, -6, 0], [21, 24, -6, 0, 0, 0], [27, 24, 0, 0, 6, 0], [27, 31, 6, 0, 0, 0], [18, 31]])],
    { s: createAnimated([[0, [100, 100, 100]], [8, [0, 100, 100]], [16, [-100, 100, 100]], [24, [100, 100, 100]]]) }),
  note: () => buildIcon('note', [drawBox('page', [24, 24], [26, 32], 3), drawLine('line 1', [[17, 17], [31, 17]]), drawLine('line 2', [[17, 24], [31, 24]]), drawLine('line 3', [[17, 31], [25, 31]])], { r: animateWiggle() }),
  // 16.10.0: the summary table (a frame, its header and two rows that write themselves again)
  table: () => createAnimation('table', 48, 48, LAST_FRAME, [createLayer('table', [
    drawBox('frame', [24, 24], [32, 30], 3),
    drawLine('header', [[8, 17], [40, 17]]),
    drawLine('column', [[19, 17], [19, 39]]),
    group('row 1', [createPath([[23, 25], [35, 25]], false), createStroke(INK, STROKE), trim(0, createAnimated([[0, 100], [5, 0, 'out'], [14, 100]], true))]),
    group('row 2', [createPath([[23, 32], [32, 32]], false), createStroke(INK, STROKE), trim(0, createAnimated([[3, 100], [8, 0, 'out'], [18, 100]], true))]),
  ])]),
  pulse: () => createAnimation('pulse', 48, 48, LAST_FRAME, [createLayer('pulse', [
    group('trace', [createPath([[6, 26], [15, 26], [20, 14], [27, 36], [32, 26], [42, 26]], false), createStroke(INK, STROKE), trim(0, createAnimated([[0, 100], [1, 0, 'out'], [20, 100]], true))]),
  ])]),
  user: () => buildIcon('user', [drawRing('head', [24, 17], [14, 14]), drawLine('body', [[11, 40], [11, 36, 0, 0, 0, -9], [37, 36, 0, -9, 0, 0], [37, 40]])], { s: animatePress() }),
  plus: () => buildIcon('plus', [drawLine('vertical', [[24, 11], [24, 37]]), drawLine('horizontal', [[11, 24], [37, 24]])], { r: animateSpin(180), s: animatePress() }),
  share: () => buildIcon('share', [drawRing('top', [34, 12], [9, 9]), drawRing('left', [13, 24], [9, 9]), drawRing('bottom', [34, 36], [9, 9]), drawLine('up', [[17, 22], [30, 14]]), drawLine('down', [[17, 26], [30, 34]])], { s: animatePress() }),
  trash: () => createAnimation('trash', 48, 48, LAST_FRAME, [
    createLayer('lid', [drawLine('lid', [[9, 13], [39, 13]]), drawLine('knob', [[19, 13], [19, 8], [29, 8], [29, 13]])],
      { a: createStatic([39, 13, 0]), p: createStatic([39, 13, 0]), r: createAnimated([[0, 0], [8, 28, 'out'], [24, 0]], true) }),
    createLayer('can', [drawLine('can', [[12, 17], [14, 40], [34, 40], [36, 17]]), drawLine('rib 1', [[20, 22], [20, 34]]), drawLine('rib 2', [[28, 22], [28, 34]])]),
  ]),
  pencil: () => buildIcon('pencil', [drawLine('pencil', [[30, 9], [39, 18], [18, 39], [9, 39], [9, 30]], true), drawLine('edge', [[25, 14], [34, 23]])],
    { p: createAnimated([[0, CENTER], [6, [21, 27, 0]], [12, [27, 21, 0]], [18, [22, 26, 0]], [24, CENTER]]) }),
  door: () => buildIcon('door', [drawLine('frame', [[22, 9], [10, 9], [10, 39], [22, 39]]), drawLine('arrow', [[19, 24], [39, 24]]), drawLine('head', [[32, 17], [39, 24], [32, 31]])], { p: animateNudge(5, 0) }),
  phone: () => buildIcon('phone', [drawBox('phone', [24, 24], [20, 34], 4), drawLine('button', [[21, 35], [27, 35]])],
    { p: createAnimated([[0, CENTER], [6, [24, 18, 0], 'out'], [14, [24, 27, 0]], [24, CENTER]]) }),
  globe: () => buildIcon('globe', [drawRing('globe', [24, 24], [30, 30]), drawLine('equator', [[9, 24], [39, 24]]), group('meridian', [createEllipse([24, 24], [12, 30]), createStroke(INK, STROKE)])], { r: animateSpin(360) }),
  close: () => buildIcon('close', [drawLine('a', [[13, 13], [35, 35]]), drawLine('b', [[35, 13], [13, 35]])], { r: animateSpin(90) }),
  check: () => createAnimation('check', 48, 48, LAST_FRAME, [createLayer('check', [
    group('check', [createPath([[10, 25], [20, 35], [38, 14]], false), createStroke(INK, 4), trim(0, createAnimated([[0, 100], [1, 0, 'out'], [16, 100]], true))]),
  ])]),
  camera: () => buildIcon('camera', [drawBox('body', [24, 27], [34, 22], 4), drawLine('top', [[17, 16], [20, 11], [28, 11], [31, 16]]), drawRing('lens', [24, 27], [11, 11])], { s: animatePress() }),
  download: () => buildIcon('download', [drawLine('stem', [[24, 8], [24, 30]]), drawLine('head', [[15, 22], [24, 31], [33, 22]]), drawLine('tray', [[9, 33], [9, 39], [39, 39], [39, 33]])], { p: animateNudge(0, 4) }),
  copy: () => buildIcon('copy', [drawBox('back', [20, 20], [20, 22], 3), drawBox('front', [28, 28], [20, 22], 3)], { p: animateNudge(2, -2) }),
  bell: () => buildIcon('bell', [
    drawLine('bell', [[12, 34], [15, 30], [15, 21, 0, 0, 0, -6], [24, 11, -6, 0, 6, 0], [33, 21, 0, -6, 0, 0], [33, 30], [36, 34]], true),
    drawLine('knob', [[24, 7], [24, 11]]), drawLine('clapper', [[20, 39], [28, 39]])], { r: animateWiggle() }),
}
