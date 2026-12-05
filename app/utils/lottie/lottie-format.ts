/**
 * Bodymovin (Lottie) JSON, the subset our animations use (see scripts/generate-lottie.mjs). It is plain,
 * standard Lottie, so the same files also play in lottie-web. Property names are dictated by the format.
 */

export type Vector = number[]

export interface BezierShape {
  /** In-tangents, out-tangents and vertices; c = closed */
  i: Vector[]
  o: Vector[]
  v: Vector[]
  c: boolean
}

export interface EasingHandle {
  x: number | number[]
  y: number | number[]
}

export interface Keyframe<TValue> {
  /** Frame */
  t: number
  /** Start value (and end value in Bodymovin 4) */
  s: TValue
  e?: TValue
  /** Hold: no interpolation until the next keyframe */
  h?: number
  i?: EasingHandle
  o?: EasingHandle
}

/** An animatable property: a = 1 when `k` holds keyframes. */
export interface AnimatableProperty<TValue> {
  a: 0 | 1
  k: TValue | Keyframe<TValue>[]
}

export interface LayerTransform {
  a?: AnimatableProperty<Vector>
  p?: AnimatableProperty<Vector>
  s?: AnimatableProperty<Vector>
  r?: AnimatableProperty<number>
  o?: AnimatableProperty<number>
}

export type ShapeItem
  = | { ty: 'gr', it: ShapeItem[], hd?: boolean, nm?: string }
    | { ty: 'rc', p: AnimatableProperty<Vector>, s: AnimatableProperty<Vector>, r: AnimatableProperty<number>, hd?: boolean }
    | { ty: 'el', p: AnimatableProperty<Vector>, s: AnimatableProperty<Vector>, hd?: boolean }
    | {
      ty: 'sr'
      sy: 1 | 2
      p: AnimatableProperty<Vector>
      pt: AnimatableProperty<number>
      r: AnimatableProperty<number>
      or: AnimatableProperty<number>
      ir?: AnimatableProperty<number>
      hd?: boolean
    }
    | { ty: 'sh', ks: AnimatableProperty<BezierShape>, hd?: boolean }
    | { ty: 'fl', c: AnimatableProperty<Vector>, o: AnimatableProperty<number>, r?: number, hd?: boolean }
    | { ty: 'st', c: AnimatableProperty<Vector>, o: AnimatableProperty<number>, w: AnimatableProperty<number>, lc?: number, lj?: number, hd?: boolean }
    | { ty: 'tm', s: AnimatableProperty<number>, e: AnimatableProperty<number>, o: AnimatableProperty<number>, hd?: boolean }
    | ({ ty: 'tr', hd?: boolean } & LayerTransform)

export type GeometryItem = Extract<ShapeItem, { ty: 'rc' | 'el' | 'sr' | 'sh' }>
export type FillItem = Extract<ShapeItem, { ty: 'fl' }>
export type StrokeItem = Extract<ShapeItem, { ty: 'st' }>
export type TrimItem = Extract<ShapeItem, { ty: 'tm' }>
export type GroupTransformItem = Extract<ShapeItem, { ty: 'tr' }>

export interface LottieLayer {
  /** 4 = shape layer, 3 = null (only moves its children) */
  ty: number
  ind: number
  parent?: number
  ip: number
  op: number
  ks: LayerTransform
  shapes?: ShapeItem[]
  nm?: string
  hd?: boolean
}

export interface LottieMarker {
  cm: string
  tm: number
  dr: number
}

export interface LottieAnimation {
  v: string
  /** Frames per second, in point, out point, width, height */
  fr: number
  ip: number
  op: number
  w: number
  h: number
  nm?: string
  layers: LottieLayer[]
  markers?: LottieMarker[]
}
