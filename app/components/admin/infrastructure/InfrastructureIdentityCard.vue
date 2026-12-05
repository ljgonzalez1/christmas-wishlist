<script setup lang="ts">
import type { InfrastructureView, SiteIdentityView } from '#shared/contracts/infrastructure'
import { LANGUAGES } from '#shared/i18n/locale-codes'
import { siteIdentitySchema } from '#shared/validation/admin-site'
import { useInfrastructureSection } from '~/composables/infrastructure-section'
import { useI18n } from '~/composables/i18n'
import { useAdminInfrastructureService } from '~/composables/services'

/** The site's name and description per language, and what search engines and bots may do. */
const props = defineProps<{ identity: SiteIdentityView }>()
const emit = defineEmits<{ saved: [view: InfrastructureView] }>()
const { translate } = useI18n()
const service = useAdminInfrastructureService()
const values = reactive<SiteIdentityView>(structuredClone(props.identity))
const { fieldErrors, formError, isSaving, saveSection } = useInfrastructureSection(siteIdentitySchema, () => ({ ...values }), identity => service.saveIdentity(identity), view => emit('saved', view))
const baseId = useId()
</script>

<template>
  <FormCard
    :title="translate('admin.infrastructure.identityTitle')"
    :error="formError"
    :is-saving="isSaving"
    @submit="saveSection"
  >
    <div class="grid gap-3 sm:grid-cols-2 sm:gap-4">
      <template
        v-for="language in LANGUAGES"
        :key="language"
      >
        <div>
          <label
            :for="`${baseId}-name-${language}`"
            class="label"
          >{{ translate('admin.infrastructure.siteName', { language: translate(`lang.${language}`) }) }}<RequiredMark :is-required="true" /></label>
          <input
            :id="`${baseId}-name-${language}`"
            v-model="values.name[language]"
            class="input"
            maxlength="60"
            :aria-invalid="!!fieldErrors[`name.${language}`]"
            :aria-describedby="`${baseId}-name-${language}-error`"
          >
          <FieldError
            :id="`${baseId}-name-${language}-error`"
            :message="fieldErrors[`name.${language}`]"
          />
        </div>
        <div>
          <label
            :for="`${baseId}-description-${language}`"
            class="label"
          >{{ translate('admin.infrastructure.siteDescription', { language: translate(`lang.${language}`) }) }}<RequiredMark :is-required="false" /></label>
          <input
            :id="`${baseId}-description-${language}`"
            v-model="values.description[language]"
            class="input"
            maxlength="300"
            :aria-invalid="!!fieldErrors[`description.${language}`]"
            :aria-describedby="`${baseId}-description-${language}-error`"
          >
          <FieldError
            :id="`${baseId}-description-${language}-error`"
            :message="fieldErrors[`description.${language}`]"
          />
        </div>
      </template>
      <SettingSwitch
        v-model="values.indexable"
        :label="translate('admin.infrastructure.indexable')"
      />
      <SettingSwitch
        v-model="values.allowAi"
        :label="translate('admin.infrastructure.allowAi')"
        :hint="translate('admin.infrastructure.allowAiHint')"
        :disabled="!values.indexable"
      />
      <SettingSwitch
        v-model="values.blockBots"
        :label="translate('admin.infrastructure.blockBots')"
      />
    </div>
  </FormCard>
</template>
