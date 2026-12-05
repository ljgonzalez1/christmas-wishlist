<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
/**
 * One card of the flip clock. When the value changes the upper leaf (old value) folds down and the lower leaf (new
 * value) unfolds, like a split-flap display. CSS 3D transforms with -webkit- prefixes for old mobile engines.
 * Without motion the digits simply change.
 */
const props = defineProps<{ value: number, digits: number, label: string, animate: boolean }>()
const FLIP_DURATION_MS = TUNING.appComponentsUiFlipUnit.FLIP_DURATION_MS

function formatDigits(value: number): string {
  return String(Math.max(0, value)).padStart(props.digits, '0')
}

const currentText = ref(formatDigits(props.value))
const previousText = ref(currentText.value)
const isFlipping = ref(false)
const flipRound = ref(0)
let settleTimer: ReturnType<typeof setTimeout> | undefined

function showWithoutAnimation(text: string): void {
  currentText.value = text
  previousText.value = text
  isFlipping.value = false
}

function startFlip(text: string): void {
  previousText.value = currentText.value
  currentText.value = text
  isFlipping.value = false
  flipRound.value++
  // Next frame: restarts the animation even if a flip is still running
  requestAnimationFrame(() => {
    isFlipping.value = true
    settleTimer = setTimeout(() => {
      isFlipping.value = false
      previousText.value = currentText.value
    }, FLIP_DURATION_MS)
  })
}

watch(() => props.value, (value) => {
  const text = formatDigits(value)
  if (text === currentText.value) return
  clearTimeout(settleTimer)
  if (props.animate) startFlip(text)
  else showWithoutAnimation(text)
})
onBeforeUnmount(() => clearTimeout(settleTimer))
</script>

<template>
  <div class="flip-unit">
    <div
      class="flip-card"
      :class="{ 'is-flipping': isFlipping, 'is-wide': digits > 2 }"
      aria-hidden="true"
    >
      <span class="flip-half flip-top"><span>{{ currentText }}</span></span>
      <span class="flip-half flip-bottom"><span>{{ isFlipping ? previousText : currentText }}</span></span>
      <template v-if="isFlipping">
        <span
          :key="`top${flipRound}`"
          class="flip-half flip-leaf flip-leaf-top"
        ><span>{{ previousText }}</span></span>
        <span
          :key="`bottom${flipRound}`"
          class="flip-half flip-leaf flip-leaf-bottom"
        ><span>{{ currentText }}</span></span>
      </template>
      <span class="flip-hinge" />
    </div>
    <span class="flip-label">{{ label }}</span>
  </div>
</template>

<style>
.flip-unit { display: -webkit-box; display: -webkit-flex; display: flex; -webkit-box-orient: vertical; -webkit-flex-direction: column; flex-direction: column; -webkit-box-align: center; -webkit-align-items: center; align-items: center; gap: 0.55rem; min-width: 0; }
.flip-card {
  --flip-h: clamp(3.6rem, 2.2rem + 7.2vw, 9.5rem);
  position: relative;
  width: calc(var(--flip-h) * 0.98);
  height: var(--flip-h);
  -webkit-perspective: 420px;
  perspective: 420px;
  font-size: calc(var(--flip-h) * 0.6);
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  line-height: 1;
  color: #fffaf1;
  border-radius: calc(var(--flip-h) * 0.12);
  box-shadow: 0 18px 40px -18px rgb(0 0 0 / 0.55), 0 2px 0 rgb(255 255 255 / 0.06) inset;
}
.flip-card.is-wide { width: calc(var(--flip-h) * 1.42); }
.flip-half {
  position: absolute;
  left: 0;
  right: 0;
  height: 50%;
  overflow: hidden;
  background: #16202f;
  background: -webkit-linear-gradient(top, #253247, #141d2b);
  background: linear-gradient(180deg, #253247, #141d2b);
  -webkit-backface-visibility: hidden;
  backface-visibility: hidden;
}
.flip-half > span {
  position: absolute;
  left: 0;
  right: 0;
  height: 200%;
  display: -webkit-box; display: -webkit-flex; display: flex;
  -webkit-box-align: center; -webkit-align-items: center; align-items: center;
  -webkit-box-pack: center; -webkit-justify-content: center; justify-content: center;
}
.flip-top { top: 0; border-radius: calc(var(--flip-h) * 0.12) calc(var(--flip-h) * 0.12) 0 0; }
.flip-top > span { top: 0; }
.flip-bottom {
  bottom: 0;
  border-radius: 0 0 calc(var(--flip-h) * 0.12) calc(var(--flip-h) * 0.12);
  background: -webkit-linear-gradient(top, #121a27, #1c2738);
  background: linear-gradient(180deg, #121a27, #1c2738);
}
.flip-bottom > span { top: -100%; }
.flip-leaf { z-index: 2; }
.flip-leaf-top {
  top: 0;
  -webkit-transform-origin: 50% 100%;
  transform-origin: 50% 100%;
  border-radius: calc(var(--flip-h) * 0.12) calc(var(--flip-h) * 0.12) 0 0;
  -webkit-animation: flip-fold 0.3s ease-in both;
  animation: flip-fold 0.3s ease-in both;
}
.flip-leaf-top > span { top: 0; }
.flip-leaf-bottom {
  bottom: 0;
  -webkit-transform-origin: 50% 0;
  transform-origin: 50% 0;
  border-radius: 0 0 calc(var(--flip-h) * 0.12) calc(var(--flip-h) * 0.12);
  -webkit-transform: rotateX(90deg);
  transform: rotateX(90deg);
  -webkit-animation: flip-unfold 0.3s ease-out 0.3s both;
  animation: flip-unfold 0.3s ease-out 0.3s both;
  background: -webkit-linear-gradient(top, #121a27, #1c2738);
  background: linear-gradient(180deg, #121a27, #1c2738);
}
.flip-leaf-bottom > span { top: -100%; }
.flip-hinge { position: absolute; left: 0; right: 0; top: 50%; height: 2px; margin-top: -1px; background: rgb(0 0 0 / 0.55); box-shadow: 0 1px 0 rgb(255 255 255 / 0.06); z-index: 3; }
.flip-hinge::before, .flip-hinge::after { content: ""; position: absolute; top: -3px; width: 5px; height: 8px; border-radius: 2px; background: #0b111b; }
.flip-hinge::before { left: -2px; }
.flip-hinge::after { right: -2px; }
.flip-label { font-size: clamp(0.62rem, 0.5rem + 0.6vw, 1.05rem); font-weight: 800; letter-spacing: 0.18em; text-transform: uppercase; color: var(--muted); }
@-webkit-keyframes flip-fold { from { -webkit-transform: rotateX(0); } to { -webkit-transform: rotateX(-90deg); } }
@keyframes flip-fold { from { transform: rotateX(0); } to { transform: rotateX(-90deg); } }
@-webkit-keyframes flip-unfold { from { -webkit-transform: rotateX(90deg); } to { -webkit-transform: rotateX(0); } }
@keyframes flip-unfold { from { transform: rotateX(90deg); } to { transform: rotateX(0); } }
</style>
