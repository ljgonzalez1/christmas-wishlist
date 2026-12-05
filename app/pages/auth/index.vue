<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import { useSessionService } from '~/composables/services'
import { isSignOutNotice, useSession, type SignOutNotice } from '~/composables/session'
import { restorePageSession } from '~/utils/session-handoff'
import { sanitizeRedirect } from '~/utils/navigation-paths'
import { useI18n } from '~/composables/i18n'
import { useSignInForm } from '~/composables/sign-in-form'
import { useSiteSettings } from '~/composables/site-settings'

definePageMeta({ layout: 'auth' })
const { translate, formatShortDateTime } = useI18n()
useHead(() => ({ title: translate('auth.loginTitle') }))
const route = useRoute()
const settings = useSiteSettings()
const fieldIds = { login: useId(), password: useId(), remember: useId(), rememberHint: useId() }
const { values, errorMessage, maintenanceMessage, isBusy, submitSignIn } = useSignInForm()

const NOTICE_KEYS = { signedOut: 'auth.signedOut', credentialsChanged: 'auth.signedOutEverywhere', accountDeleted: 'api.accountDeleted', pageClosed: 'auth.signedOutPageClosed' } as const satisfies Record<SignOutNotice, string>
/** Why the person is here again: they signed out, every session closed after a credential change, or the account is gone */
const notice = computed(() => (isSignOutNotice(route.query.notice) ? translate(NOTICE_KEYS[route.query.notice]) : ''))
/** The form sent without the page's script (server/routes/auth/index.post.ts) came back with this code */
const FORM_ERROR_KEYS = {
  credentials: 'errors.badCredentials', locked: 'auth.formLocked', pending: 'errors.pending', blocked: 'errors.blocked',
  maintenance: 'errors.maintenance', missing: 'auth.loginMissing', origin: 'errors.origin', unknown: 'common.unknownError',
} as const
const formError = computed(() => {
  const code = route.query.error
  return typeof code === 'string' && code in FORM_ERROR_KEYS ? translate(FORM_ERROR_KEYS[code as keyof typeof FORM_ERROR_KEYS]) : ''
})
const shownError = computed(() => errorMessage.value || formError.value)

/**
 * Sent here although the browser IS signed in: its session cookie lives only on the API's host (signed in through
 * it before this page's host had one). The session is handed over to this host and the page reloads signed in.
 * Sent from the home page because this browser's remembered session ended (?session=ended, 16.4): said once the
 * repair found no session (never while it may still lead home).
 */
const sessionService = useSessionService()
const { account, homePath, refreshSession } = useSession()
const isSessionEnded = ref(false)
onMounted(async () => {
  if (!route.query.notice && await restorePageSession(settings.value.network, sessionService)) {
    await navigateTo(sanitizeRedirect(route.query.next, PAGE_PATHS.home), { external: true, replace: true })
    return
  }
  if (route.query.session !== 'ended') return
  // Asked once more: a moment's failure of the page's server must not pass for an ended session
  await refreshSession()
  if (account.value) await navigateTo(homePath.value, { replace: true })
  else isSessionEnded.value = true
})
</script>

<template>
  <div>
    <h1 class="title-display text-fluid-h1">
      {{ translate('auth.loginTitle') }}
    </h1>
    <p class="mt-1 text-muted">
      {{ translate('auth.loginLead') }}
    </p>
    <p
      v-if="notice"
      role="status"
      class="glass-soft ln-pop-in mt-3 border-ok/40 bg-ok/10 p-3 text-sm font-semibold"
    >
      {{ notice }}
    </p>
    <p
      v-else-if="isSessionEnded"
      role="status"
      class="glass-soft ln-pop-in mt-3 border-gold-400/60 bg-gold-300/15 p-3 text-sm font-semibold"
    >
      {{ translate('auth.sessionEnded') }}
    </p>
    <p
      v-if="settings.maintenance"
      class="glass-soft mt-3 border-warn/40 bg-warn/10 p-3 text-sm font-semibold"
    >
      {{ translate('auth.maintenanceAdminOnly') }}
      <span
        v-if="settings.maintenanceUntil"
        class="mt-1 block font-normal"
      >{{ translate('maintenance.backAt', { date: formatShortDateTime(settings.maintenanceUntil) }) }}</span>
    </p>
    <form
      method="post"
      class="mt-4 grid gap-3 sm:mt-6 sm:gap-4"
      novalidate
      @submit.prevent="submitSignIn"
    >
      <div>
        <label
          :for="fieldIds.login"
          class="label"
        >{{ translate('auth.loginField') }}<RequiredMark :is-required="true" /></label>
        <input
          :id="fieldIds.login"
          v-model="values.login"
          name="username"
          class="input"
          autocomplete="username"
          autocapitalize="off"
          spellcheck="false"
          maxlength="320"
          required
        >
      </div>
      <PasswordField
        :id="fieldIds.password"
        v-model="values.password"
        autocomplete="current-password"
      />
      <div>
        <label
          :for="fieldIds.remember"
          class="flex items-center gap-2 font-semibold"
        >
          <input
            :id="fieldIds.remember"
            v-model="values.remember"
            name="remember"
            type="checkbox"
            class="size-5 accent-berry-600"
            :aria-describedby="fieldIds.rememberHint"
          >
          {{ translate('auth.remember') }}
        </label>
        <p
          :id="fieldIds.rememberHint"
          class="hint ms-7"
        >
          {{ translate('auth.rememberHint') }}
        </p>
      </div>
      <div
        v-if="shownError"
        class="grid gap-1"
        role="alert"
      >
        <p class="field-error">
          {{ shownError }}
        </p>
        <p
          v-if="maintenanceMessage"
          class="text-sm text-muted"
        >
          {{ maintenanceMessage }}
        </p>
      </div>
      <button
        type="submit"
        class="btn btn-primary w-full"
        :disabled="isBusy"
      >
        <span
          v-if="isBusy"
          class="spinner"
        />{{ translate('auth.loginButton') }}
      </button>
      <RequiredLegend class="col-span-full" />
    </form>
    <div class="mt-4 flex flex-wrap justify-between gap-3 text-sm sm:mt-6">
      <NuxtLink
        :to="PAGE_PATHS.forgotPassword"
        class="link"
      >
        {{ translate('auth.forgotLink') }}
      </NuxtLink>
      <NuxtLink
        v-if="settings.registrationMode !== 'admin'"
        :to="PAGE_PATHS.createAccount"
        class="link"
      >
        {{ translate('auth.requestLink') }}
      </NuxtLink>
    </div>
  </div>
</template>
