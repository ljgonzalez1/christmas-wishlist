import { useMediaQuery } from '@vueuse/core'
import { useDisplayPreferences } from './display-preferences'

/**
 * Whether to animate: the person's choice (Settings → Display) combined with the system's "reduce motion". The
 * media query is false on the server and while hydrating, so it may only change what happens after mounting.
 */
export function useMotion() {
  const preferences = useDisplayPreferences()
  const systemReducesMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const isFullMotion = computed(() => preferences.value.motion === 'on' || (preferences.value.motion === 'auto' && !systemReducesMotion.value))
  const isMotionOff = computed(() => preferences.value.motion === 'off')
  const isReducedMotion = computed(() => !isFullMotion.value && !isMotionOff.value)
  return { isFullMotion, isReducedMotion, isMotionOff }
}
