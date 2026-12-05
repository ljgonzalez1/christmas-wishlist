<script setup lang="ts">
import type { DeploymentInfo } from '#shared/contracts/admin'
import { useI18n } from '~/composables/i18n'
import { useToast } from '~/composables/toast'

/** Deployment ID, code hash and schema hash: when one changes, sessions and browser caches are discarded. */
const props = defineProps<{ deployment: DeploymentInfo }>()
const { translate, formatShortDateTime } = useI18n()
const toast = useToast()
const rows = computed(() => [
  { label: translate('admin.system.deploymentId'), value: props.deployment.id },
  { label: translate('admin.system.codeHash'), value: props.deployment.codeHash },
  { label: translate('admin.system.schemaHash'), value: props.deployment.schemaHash },
])

async function copyValue(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    toast.showSuccess(translate('common.copied'))
  }
  catch {
    // Clipboard not allowed here: the text stays selectable
  }
}
</script>

<template>
  <section class="card grid gap-2 sm:gap-3">
    <h2 class="section-title">
      {{ translate('admin.system.deployment') }}
    </h2>
    <p class="text-sm text-muted">
      {{ translate('admin.system.deploymentLead') }}
    </p>
    <dl class="grid gap-2 text-sm">
      <div
        v-for="row in rows"
        :key="row.label"
        class="grid gap-0.5"
      >
        <dt class="font-semibold text-muted">
          {{ row.label }}
        </dt>
        <dd class="flex min-w-0 items-center gap-2">
          <code class="min-w-0 flex-1 truncate rounded-lg bg-surface-soft px-2 py-1 font-mono text-xs">{{ row.value || '—' }}</code>
          <button
            v-if="row.value"
            type="button"
            class="btn btn-ghost btn-sm shrink-0"
            :aria-label="translate('common.copy')"
            @click="copyValue(row.value)"
          >
            <LottieIcon name="copy" />
          </button>
        </dd>
      </div>
      <div
        v-if="deployment.firstSeenAt"
        class="grid gap-0.5"
      >
        <dt class="font-semibold text-muted">
          {{ translate('admin.system.since') }}
        </dt>
        <dd>{{ formatShortDateTime(deployment.firstSeenAt) }}</dd>
      </div>
    </dl>
  </section>
</template>
