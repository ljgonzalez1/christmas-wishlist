<script setup lang="ts">
import type { NuxtError } from '#app'
import type { MessageKey } from '#shared/i18n/message-types'
import { useI18n } from '~/composables/i18n'
import { useSession } from '~/composables/session'
import { buildSignInPath, sanitizeRedirect } from '~/utils/navigation-paths'

/**
 * Error page: 404, 503 (maintenance), 401 (a private page without a session, or a page that is not for this
 * account) and anything else. Always offers "Back to home"; a guest also gets "Sign in" back to the same page.
 */
type ErrorKind = 'notFound' | 'maintenance' | 'unauthorized' | 'forbidden' | 'failure'

interface ErrorView {
  icon: string
  titleKey: MessageKey
  leadKey: MessageKey
}

interface AccessErrorData {
  reason?: unknown
  next?: unknown
}

const ERROR_VIEWS: Record<ErrorKind, ErrorView> = {
  notFound: { icon: '🧭', titleKey: 'errors.pageNotFound', leadKey: 'errors.pageNotFoundLead' },
  maintenance: { icon: '🛠️', titleKey: 'maintenance.title', leadKey: 'maintenance.lead' },
  unauthorized: { icon: '🔒', titleKey: 'errors.unauthorizedTitle', leadKey: 'errors.unauthorizedLead' },
  forbidden: { icon: '🚫', titleKey: 'errors.forbiddenTitle', leadKey: 'errors.forbiddenLead' },
  failure: { icon: '🎅', titleKey: 'errors.pageError', leadKey: 'errors.pageErrorLead' },
}

const props = defineProps<{ error: NuxtError }>()
const { translate } = useI18n()
const { homePath } = useSession()
const statusCode = computed(() => props.error.statusCode ?? 500)
const accessData = computed<AccessErrorData>(() => (props.error.data && typeof props.error.data === 'object' ? props.error.data as AccessErrorData : {}))

function classifyError(status: number, reason: unknown): ErrorKind {
  if (status === 404) return 'notFound'
  if (status === 503) return 'maintenance'
  if (status === 401 || status === 403) return reason === 'role' ? 'forbidden' : 'unauthorized'
  return 'failure'
}

const kind = computed(() => classifyError(statusCode.value, accessData.value.reason))
const view = computed(() => ERROR_VIEWS[kind.value])
const nextPath = computed(() => sanitizeRedirect(accessData.value.next, ''))

useHead(() => ({ title: `${statusCode.value} · ${translate(view.value.titleKey)}` }))

function goHome(): Promise<void> {
  return clearError({ redirect: homePath.value })
}

function goToSignIn(): Promise<void> {
  return clearError({ redirect: buildSignInPath(nextPath.value || null) })
}
</script>

<template>
  <div class="relative z-[1] grid min-h-dvh place-items-center p-2 sm:p-4">
    <AppBackground
      :stars="14"
      :snow="10"
    />
    <main
      id="main"
      class="glass relative w-full max-w-lg p-4 text-center animate-float-in sm:p-8"
    >
      <p
        class="text-5xl sm:text-6xl"
        aria-hidden="true"
      >
        {{ view.icon }}
      </p>
      <p class="mt-2 font-mono text-xs font-bold tracking-widest text-muted">
        {{ statusCode }}
      </p>
      <h1 class="title-display mt-1 text-fluid-h1">
        {{ translate(view.titleKey) }}
      </h1>
      <p class="mt-3 text-muted">
        {{ translate(view.leadKey) }}
      </p>
      <div class="mt-5 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          class="btn btn-primary"
          @click="goHome"
        >
          {{ translate('errors.backHome') }}
        </button>
        <button
          v-if="kind === 'unauthorized'"
          type="button"
          class="btn btn-ghost"
          @click="goToSignIn"
        >
          {{ translate('nav.login') }}
        </button>
      </div>
    </main>
  </div>
</template>
