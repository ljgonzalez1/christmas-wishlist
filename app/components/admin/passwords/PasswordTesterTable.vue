<script setup lang="ts">
import type { CheckId, CheckResult, EngineResult, PasswordEvaluation } from '#shared/password/evaluation-types'
import { ENGINE_IDS, ENGINE_LABELS, type EngineId } from '#shared/password/engine-ids'
import { listEnabledChecks } from '#shared/password/evaluation'
import type { PasswordPolicy } from '#shared/password/policy'
import { useI18n } from '~/composables/i18n'

/** Each heuristic and blocking check, as this browser's workers and (optionally) the server evaluated them. */
const props = defineProps<{ policy: PasswordPolicy, browser: PasswordEvaluation | null, server: PasswordEvaluation | null, isEvaluating: boolean, rulesPassed: boolean }>()
const { translate } = useI18n()
const CHECK_IDS: readonly CheckId[] = ['dictionary', 'customDictionary', 'pwned']
const PLACEHOLDER = '—'

const formatNumber = (value: number | null | undefined, digits = 1): string => (value === null || value === undefined ? PLACEHOLDER : value.toFixed(digits))
const findEngine = (evaluation: PasswordEvaluation | null, engineId: EngineId): EngineResult | null => evaluation?.engines.find(engine => engine.id === engineId) ?? null
const findCheck = (evaluation: PasswordEvaluation | null, checkId: CheckId): CheckResult | null => evaluation?.checks.find(check => check.id === checkId) ?? null

function describeEngineStatus(engineId: EngineId): string {
  const setting = props.policy.strength.engines[engineId]
  if (!props.policy.strength.enabled || !setting.enabled) return translate('admin.passwords.st.off')
  const engine = findEngine(props.browser, engineId)
  if (!engine) return props.isEvaluating ? '…' : PLACEHOLDER
  return engine.elapsedMs === undefined ? translate(`admin.passwords.st.${engine.status}`) : `${translate(`admin.passwords.st.${engine.status}`)} · ${engine.elapsedMs} ms`
}

function describeServerEngine(engineId: EngineId): string {
  if (!props.server) return PLACEHOLDER
  const engine = findEngine(props.server, engineId)
  return engine ? `${formatNumber(engine.score)} · ${translate(`admin.passwords.st.${engine.status}`)}` : translate('admin.passwords.st.off')
}

function describeCheck(evaluation: PasswordEvaluation | null, checkId: CheckId, isBrowser: boolean): string {
  if (!listEnabledChecks(props.policy.dictionaries).includes(checkId)) return translate('admin.passwords.st.off')
  const check = findCheck(evaluation, checkId)
  if (check) return translate(`admin.passwords.st.${check.status}`)
  return isBrowser && props.isEvaluating ? '…' : PLACEHOLDER
}

function summarize(evaluation: PasswordEvaluation | null, rulesPassed: boolean): string {
  if (!evaluation) return PLACEHOLDER
  const category = evaluation.category ? translate(`password.category.${evaluation.category}`) : PLACEHOLDER
  return `${formatNumber(evaluation.score)} · ${category} · ${translate(`password.decision.${rulesPassed ? evaluation.decision : 'reject'}`)}`
}
</script>

<template>
  <div class="overflow-x-auto">
    <table class="w-full min-w-[34rem] text-left text-sm">
      <thead class="text-muted">
        <tr>
          <th class="py-1 pr-3">
            {{ translate('admin.passwords.engine') }}
          </th>
          <th class="py-1 pr-3">
            {{ translate('admin.passwords.weight') }}
          </th>
          <th class="py-1 pr-3">
            {{ translate('admin.passwords.native') }}
          </th>
          <th class="py-1 pr-3">
            {{ translate('admin.passwords.score') }}
          </th>
          <th class="py-1 pr-3">
            {{ translate('admin.passwords.status') }}
          </th>
          <th class="py-1 pr-3">
            {{ translate('admin.passwords.serverResult') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="engineId in ENGINE_IDS"
          :key="engineId"
          class="border-t border-line-soft"
        >
          <td class="py-1.5 pr-3 font-mono">
            {{ ENGINE_LABELS[engineId] }}
          </td>
          <td class="py-1.5 pr-3 tabular-nums">
            {{ policy.strength.engines[engineId].weight }}
          </td>
          <td class="py-1.5 pr-3 tabular-nums">
            {{ formatNumber(findEngine(browser, engineId)?.native, 2) }}
          </td>
          <td class="py-1.5 pr-3 font-semibold tabular-nums">
            {{ formatNumber(findEngine(browser, engineId)?.score) }}
          </td>
          <td
            class="py-1.5 pr-3"
            :title="findEngine(browser, engineId)?.error"
          >
            {{ describeEngineStatus(engineId) }}
          </td>
          <td class="py-1.5 pr-3 tabular-nums">
            {{ describeServerEngine(engineId) }}
          </td>
        </tr>
        <tr
          v-for="checkId in CHECK_IDS"
          :key="checkId"
          class="border-t border-line-soft"
        >
          <td class="py-1.5 pr-3">
            {{ translate(`admin.passwords.${checkId}`) }}
          </td>
          <td class="py-1.5 pr-3">
            —
          </td>
          <td
            class="py-1.5 pr-3"
            colspan="2"
          >
            {{ findCheck(browser, checkId)?.breachCount ?? '' }}
          </td>
          <td class="py-1.5 pr-3">
            {{ describeCheck(browser, checkId, true) }}
          </td>
          <td class="py-1.5 pr-3">
            {{ server ? describeCheck(server, checkId, false) : PLACEHOLDER }}
          </td>
        </tr>
      </tbody>
      <tfoot>
        <tr class="border-t-2 border-line-soft font-semibold">
          <td
            class="py-2 pr-3"
            colspan="3"
          >
            S · {{ translate('admin.passwords.category') }} · {{ translate('admin.passwords.decision') }}
          </td>
          <td
            class="py-2 pr-3"
            colspan="2"
          >
            {{ summarize(browser, rulesPassed) }}
          </td>
          <td class="py-2 pr-3">
            {{ server ? summarize(server, server.rulesPassed) : PLACEHOLDER }}
          </td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>
