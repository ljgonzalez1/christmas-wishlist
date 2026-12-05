import { TUNING } from '#shared/config/tuning'

const TICK_MS = TUNING.appComposablesCooldown.TICK_MS

/** A visible "wait N seconds" counter (e.g. before another code can be e-mailed). Browser only. */
export function useCooldown() {
  const secondsLeft = ref(0)
  let timer: ReturnType<typeof setInterval> | undefined

  function stopCooldown(): void {
    clearInterval(timer)
    timer = undefined
  }

  function startCooldown(seconds: number): void {
    stopCooldown()
    secondsLeft.value = Math.max(0, Math.ceil(seconds))
    if (import.meta.server || secondsLeft.value === 0) return
    timer = setInterval(() => {
      secondsLeft.value = Math.max(0, secondsLeft.value - 1)
      if (secondsLeft.value === 0) stopCooldown()
    }, TICK_MS)
  }

  onBeforeUnmount(stopCooldown)
  return { secondsLeft, startCooldown }
}
