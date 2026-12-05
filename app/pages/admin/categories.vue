<script setup lang="ts">
import { useCategoryEditor } from '~/composables/category-editor'
import { useI18n } from '~/composables/i18n'

/** Gift categories with a name in every language, an emoji and an order. */
definePageMeta({ layout: 'admin' })
const { translate } = useI18n()
useHead(() => ({ title: translate('admin.categories.title') }))
const { categories, values, errors, languages, startEditingCategory, resetCategoryForm, saveCategory, deleteCategory } = await useCategoryEditor()
const { fieldErrors, formError } = errors
const baseId = useId()
</script>

<template>
  <div class="grid gap-3 sm:gap-5">
    <PageHeader :title="translate('admin.categories.title')" />
    <form
      method="post"
      class="card grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] sm:gap-4"
      novalidate
      @submit.prevent="saveCategory"
    >
      <h2 class="section-title col-span-full">
        {{ values.id ? translate('admin.categories.edit') : translate('admin.categories.new') }}
      </h2>
      <div
        v-for="language in languages"
        :key="language"
        class="col-span-2 sm:col-span-1"
      >
        <label
          :for="`${baseId}-${language}`"
          class="label"
        >{{ translate('admin.categories.nameIn', { language: translate(`lang.${language}`) }) }}<RequiredMark :is-required="true" /></label>
        <input
          :id="`${baseId}-${language}`"
          v-model="values.names[language]"
          class="input"
          maxlength="40"
          :lang="language"
          :aria-invalid="!!fieldErrors[`names.${language}`]"
          :aria-describedby="fieldErrors[`names.${language}`] ? `${baseId}-${language}-error` : undefined"
        >
        <FieldError
          :id="`${baseId}-${language}-error`"
          :message="fieldErrors[`names.${language}`]"
        />
      </div>
      <div>
        <label
          :for="`${baseId}-emoji`"
          class="label"
        >{{ translate('admin.categories.emoji') }}<RequiredMark :is-required="true" /></label>
        <input
          :id="`${baseId}-emoji`"
          v-model="values.emoji"
          class="input text-center"
          maxlength="8"
        >
      </div>
      <div>
        <label
          :for="`${baseId}-sort`"
          class="label"
        >{{ translate('admin.categories.sort') }}<RequiredMark :is-required="false" /></label>
        <input
          :id="`${baseId}-sort`"
          v-model.number="values.sortOrder"
          class="input"
          type="number"
          min="0"
          max="1000"
        >
      </div>
      <p
        v-if="formError"
        class="field-error col-span-full"
        role="alert"
      >
        {{ formError }}
      </p>
      <div class="col-span-full flex flex-wrap gap-2">
        <button
          type="submit"
          class="btn btn-primary"
        >
          {{ translate('common.save') }}
        </button>
        <button
          v-if="values.id"
          type="button"
          class="btn btn-ghost"
          @click="resetCategoryForm"
        >
          {{ translate('common.cancel') }}
        </button>
      </div>
    </form>
    <ul class="grid gap-1.5 sm:gap-2">
      <li
        v-for="category in categories"
        :key="category.id"
        class="glass flex flex-wrap items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4 sm:py-3"
      >
        <span
          class="text-2xl"
          aria-hidden="true"
        >{{ category.emoji }}</span>
        <span class="min-w-0 flex-1">
          <span
            v-for="(language, index) in languages"
            :key="language"
            class="block"
            :class="index === 0 ? 'font-bold' : 'text-sm text-muted'"
            :lang="language"
          >{{ category.names[language] }}</span>
        </span>
        <span class="chip">#{{ category.sortOrder }}</span>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          @click="startEditingCategory(category)"
        >
          {{ translate('common.edit') }}
        </button>
        <button
          type="button"
          class="btn btn-danger btn-sm"
          @click="deleteCategory(category)"
        >
          {{ translate('common.delete') }}
        </button>
      </li>
    </ul>
  </div>
</template>
