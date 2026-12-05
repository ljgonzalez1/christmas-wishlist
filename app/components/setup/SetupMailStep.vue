<script setup lang="ts">
import { buildDefaultSenderFor, findPreferredOrigin } from '#shared/network/origins'
import type { SetupWizard } from '~/composables/setup-wizard'

/** How e-mail leaves the site; saved when continuing and tested on the next screen. */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const values = props.wizard.values
const siteOrigin = findPreferredOrigin(values.network.frontendOrigins) ?? props.wizard.requestOrigin.value
// The same default the server uses (an address by IP is not a valid mail domain)
const defaultFromAddress = siteOrigin ? buildDefaultSenderFor(new URL(siteOrigin).hostname) : ''

/** The network is saved at the end, so the sender starts from the addresses chosen before (the "open in the
 *  browser" link follows the site's address by itself: its own field stays empty). */
onMounted(() => {
  values.mail.fromAddress ||= defaultFromAddress
})
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2 sm:gap-4">
    <MailTransportFields
      :values="values.mail"
      :stored="null"
      :field-errors="errors"
    />
    <MailSenderFields
      :values="values.mail"
      :default-from-address="defaultFromAddress"
      :site-origin="siteOrigin"
      :field-errors="errors"
    />
  </div>
</template>
