<script setup lang="ts">
import type { FamilyMember } from '#shared/contracts/account'
import { useI18n } from '~/composables/i18n'
import { useSessionState } from '~/composables/session-state'
import { useMemberService } from '~/composables/services'

/** Who an extra gift is for: someone in the app (by their name, never told) or anybody else by name. */
const publicId = defineModel<string | null>('publicId', { required: true })
const name = defineModel<string>('name', { required: true })
defineProps<{ errors: Record<string, string> }>()
const { translate } = useI18n()
const session = useSessionState()
const memberService = useMemberService()
const fieldIds = { kind: useId(), name: useId(), hint: useId() }
const members = ref<FamilyMember[]>([])
const otherMembers = computed(() => members.value.filter(member => member.id !== session.value.user?.id))

onMounted(async () => {
  try {
    members.value = (await memberService.listFamily()).items
  }
  catch {
    members.value = []
  }
})
</script>

<template>
  <div>
    <label
      :for="fieldIds.kind"
      class="label"
    >{{ translate('extras.recipientKind') }}<RequiredMark :is-required="true" /></label>
    <select
      :id="fieldIds.kind"
      v-model="publicId"
      class="input"
      :aria-describedby="publicId ? fieldIds.hint : undefined"
      :aria-invalid="!!errors.recipientPublicId"
    >
      <option :value="null">
        {{ translate('extras.recipientOutsider') }}
      </option>
      <option
        v-for="member in otherMembers"
        :key="member.publicId"
        :value="member.publicId"
      >
        {{ member.name }}
      </option>
    </select>
    <p
      v-if="publicId"
      :id="fieldIds.hint"
      class="hint"
    >
      {{ translate('extras.recipientMemberHint') }}
    </p>
    <FieldError :message="errors.recipientPublicId" />
  </div>
  <div v-if="!publicId">
    <label
      :for="fieldIds.name"
      class="label"
    >{{ translate('extras.recipientName') }}<RequiredMark :is-required="true" /></label>
    <input
      :id="fieldIds.name"
      v-model="name"
      class="input"
      maxlength="80"
      autocomplete="off"
      required
      aria-required="true"
      :placeholder="translate('extras.recipientPh')"
      :aria-invalid="!!errors.recipient"
      :aria-describedby="errors.recipient ? `${fieldIds.name}-error` : undefined"
    >
    <FieldError
      :id="`${fieldIds.name}-error`"
      :message="errors.recipient"
    />
  </div>
</template>
