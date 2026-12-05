<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useProfileService } from '~/composables/services'
import { useToast } from '~/composables/toast'
import { readFailureMessage } from '~/utils/failure-message'

/** Download everything the app keeps about the person (JSON). */
const { translate } = useI18n()
const profileService = useProfileService()
const toast = useToast()
const isBusy = ref(false)
const EXPORT_FILE_NAME = 'lista-navidena-data.json'

function saveJsonFile(content: unknown, fileName: string): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: fileName })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function downloadPersonalData(): Promise<void> {
  isBusy.value = true
  try {
    saveJsonFile(await profileService.exportPersonalData(), EXPORT_FILE_NAME)
  }
  catch (error) {
    toast.showError(readFailureMessage(error, translate('common.unknownError')))
  }
  finally {
    isBusy.value = false
  }
}
</script>

<template>
  <section class="card grid gap-2 sm:gap-3">
    <h2 class="section-title">
      {{ translate('settings.data') }}
    </h2>
    <p class="text-muted">
      {{ translate('settings.dataLead') }}
    </p>
    <button
      type="button"
      class="btn btn-ghost w-fit"
      :disabled="isBusy"
      @click="downloadPersonalData"
    >
      {{ translate('settings.downloadData') }}
    </button>
  </section>
</template>
