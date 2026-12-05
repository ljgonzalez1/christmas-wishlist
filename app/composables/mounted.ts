import type { Ref } from 'vue'

/** true only once mounted in the browser (for parts that depend on the device). */
export function useIsMounted(): Ref<boolean> {
  const isMounted = ref(false)
  onMounted(() => {
    isMounted.value = true
  })
  return isMounted
}
