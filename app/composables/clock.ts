import type { Ref } from 'vue'

/** Shared "now" in milliseconds: fixed while rendering on the server, then advanced by the client plugin. */
export function useNow(): Ref<number> {
  return useState<number>('ln-now', () => 0)
}
