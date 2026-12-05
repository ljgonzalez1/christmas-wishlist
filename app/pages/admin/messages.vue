<script setup lang="ts">
import { ADMIN_MAIL_BODY_MAX, ADMIN_MAIL_SUBJECT_MAX } from '#shared/validation/member-mails'
import { useI18n } from '~/composables/i18n'
import { useMemberMailComposer } from '~/composables/member-mail-composer'

/**
 * 16.9.0: the admin writes an e-mail to one or several members. Each one has their own count (5 in a moving window of
 * 2 days counted in blocks of 6 hours): someone who reached it is skipped, the others get it.
 */
definePageMeta({ layout: 'admin' })
const { translate, formatShortDateTime } = useI18n()
useHead(() => ({ title: translate('admin.memberMails.title') }))
const { overview, selected, filter, subject, body, errors, results, isSending, visible, selectAll, send } = await useMemberMailComposer()
const ids = { subject: useId(), body: useId(), filter: useId(), hint: useId() }
const names = computed(() => new Map((overview.value?.recipients ?? []).map(person => [person.id, person.name])))

function describeCount(person: { used: number, left: number, nextFreeAt: string | null }): string {
  if (person.left === 0 && person.nextFreeAt) return translate('admin.memberMails.full', { when: formatShortDateTime(person.nextFreeAt) })
  return translate('admin.memberMails.used', { used: person.used, limit: overview.value?.limit ?? 5 })
}
</script>

<template>
  <div class="grid gap-3 sm:gap-5">
    <PageHeader
      :title="translate('admin.memberMails.title')"
      :lead="translate('admin.memberMails.lead', { limit: overview?.limit ?? 5, hours: overview?.windowHours ?? 48, block: overview?.blockHours ?? 6 })"
    />
    <form
      method="post"
      class="card grid gap-4"
      novalidate
      @submit.prevent="send"
    >
      <fieldset class="grid gap-2">
        <legend class="label">
          {{ translate('admin.memberMails.recipients') }}<RequiredMark :is-required="true" />
        </legend>
        <div class="flex flex-wrap items-center gap-2">
          <label
            :for="ids.filter"
            class="sr-only"
            data-no-mark
          >{{ translate('admin.memberMails.filter') }}</label>
          <input
            :id="ids.filter"
            v-model="filter"
            type="search"
            class="input min-w-48 flex-1"
            :placeholder="translate('admin.memberMails.filter')"
          >
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            @click="selectAll(true)"
          >
            {{ translate('admin.memberMails.all') }}
          </button>
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            @click="selectAll(false)"
          >
            {{ translate('admin.memberMails.none') }}
          </button>
        </div>
        <ul class="grid max-h-80 gap-1 overflow-y-auto rounded-xl border border-line-soft p-2">
          <li
            v-for="person in visible"
            :key="person.id"
          >
            <label class="flex flex-wrap items-center gap-2 rounded-lg p-1.5 hover:bg-primary-soft">
              <input
                v-model="selected"
                type="checkbox"
                class="size-5 accent-berry-600"
                :value="person.id"
                :disabled="!person.hasEmail"
              >
              <span class="min-w-32 flex-1 font-semibold">{{ person.name }} <span class="font-normal text-muted">@{{ person.username }}</span></span>
              <span
                class="chip text-xs"
                :class="person.left === 0 ? 'border-bad/40 text-bad' : ''"
              >{{ person.hasEmail ? describeCount(person) : translate('admin.memberMails.noEmail') }}</span>
            </label>
          </li>
        </ul>
        <FieldError :message="errors.userIds" />
      </fieldset>
      <div>
        <label
          :for="ids.subject"
          class="label"
        >{{ translate('admin.memberMails.subject') }}<RequiredMark :is-required="true" /></label>
        <input
          :id="ids.subject"
          v-model="subject"
          class="input"
          :maxlength="ADMIN_MAIL_SUBJECT_MAX"
          required
        >
        <FieldError :message="errors.subject" />
      </div>
      <div>
        <label
          :for="ids.body"
          class="label"
        >{{ translate('admin.memberMails.body') }}<RequiredMark :is-required="true" /></label>
        <textarea
          :id="ids.body"
          v-model="body"
          class="input min-h-48"
          :maxlength="ADMIN_MAIL_BODY_MAX"
          :aria-describedby="ids.hint"
          required
        />
        <p
          :id="ids.hint"
          class="hint"
        >
          {{ translate('admin.memberMails.bodyHint') }}
        </p>
        <FieldError :message="errors.body" />
      </div>
      <div class="flex justify-end">
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="isSending"
        >
          <span
            v-if="isSending"
            class="spinner"
          />{{ translate('admin.memberMails.send') }}
        </button>
      </div>
    </form>
    <section
      v-if="results.length"
      class="card grid gap-2"
      :aria-label="translate('admin.memberMails.results')"
    >
      <h2 class="section-title">
        {{ translate('admin.memberMails.results') }}
      </h2>
      <ul class="grid gap-1">
        <li
          v-for="result in results"
          :key="result.userId"
          class="flex flex-wrap justify-between gap-2"
        >
          <span class="font-semibold">{{ names.get(result.userId) ?? result.userId }}</span>
          <span :class="result.outcome === 'sent' ? 'text-ok' : 'text-bad'">{{ translate(`admin.memberMails.outcome.${result.outcome}`, { when: result.nextFreeAt ? formatShortDateTime(result.nextFreeAt) : '' }) }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>
