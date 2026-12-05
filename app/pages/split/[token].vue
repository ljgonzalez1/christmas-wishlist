<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import { TOKEN_PATTERN } from '#shared/text/identifiers'
import { useI18n } from '~/composables/i18n'
import { useInvitationAnswer, type SplitAction } from '~/composables/invitation-answer'
import { useSplitService } from '~/composables/services'
import { loadPageData, readLoadFailureMessage } from '~/utils/page-data'

/**
 * Split invitation from the e-mailed link (no session needed). Loaded on the SERVER; answering always takes an
 * explicit click (opening the link accepts or declines nothing).
 */
definePageMeta({ layout: 'auth' })
const { translate } = useI18n()
useHead(() => ({ title: translate('split.pageTitle') }))
const route = useRoute()
const splitService = useSplitService()
const token = String(route.params.token ?? '')
const isTokenValid = TOKEN_PATTERN.test(token)
const { isBusy, errorMessage, outcome, runAnswer } = useInvitationAnswer()
const { data: invitation, error: loadError } = await useAsyncData(`split-link-${token.slice(0, 12)}`, () => (isTokenValid ? loadPageData(() => splitService.viewInvitationByLink(token)) : Promise.resolve(null)))
const loadErrorMessage = computed(() => (loadError.value ? readLoadFailureMessage(loadError.value, translate('errors.inviteNotFound')) : ''))

function answerInvitation(action: SplitAction, shareBasisPoints: number | null): Promise<void> {
  return runAnswer(action, () => splitService.answerInvitationByLink({ token, action, ...(shareBasisPoints === null ? {} : { shareBasisPoints }) }))
}
</script>

<template>
  <div class="grid gap-3 sm:gap-4">
    <h1 class="title-display text-fluid-h1">
      {{ translate('split.pageTitle') }}
    </h1>
    <p
      v-if="!isTokenValid"
      class="field-error"
    >
      {{ translate('split.badLink') }}
    </p>
    <p
      v-else-if="loadErrorMessage"
      class="field-error"
    >
      {{ loadErrorMessage }}
    </p>
    <InvitationCard
      v-else-if="invitation"
      :invitation="invitation"
      :is-busy="isBusy"
      :error-message="errorMessage"
      :outcome="outcome"
      @answer="answerInvitation"
    />
    <NuxtLink
      :to="PAGE_PATHS.home"
      class="btn btn-ghost w-fit"
    >
      {{ translate('split.goSite') }}
    </NuxtLink>
  </div>
</template>
