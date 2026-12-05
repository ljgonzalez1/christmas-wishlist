// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

/** Project rules (v6): no single-letter names, no `any`, small files, no mutation of props, no raw HTML. */
export default withNuxt(
  {
    ignores: ['.output/**', '.nuxt/**', 'node_modules/**', 'public/**', 'assets-src/**', 'docker/**', '.yarn/**'],
  },
  {
    rules: {
      // Never render raw user HTML (XSS)
      'vue/no-v-html': 'error',
      'vue/no-v-text-v-html-on-component': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'vue/multi-word-component-names': 'off',
      // Descriptive names: "response", not "r" (the discard placeholder "_" is allowed)
      'id-length': ['error', { min: 2, exceptions: ['_'], properties: 'never' }],
      '@typescript-eslint/no-explicit-any': 'error',
      // Small, focused files
      'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
      // Children emit; parents own the state (object props edited through toRef are the documented exception)
      'vue/no-mutating-props': ['error', { shallowOnly: true }],
    },
  },
  {
    // Dictionaries, locale data and the tuning table are data, not logic
    files: ['shared/i18n/messages/**/*.ts', 'shared/i18n/locales/**/*.ts', 'shared/password/regional-words.ts', 'shared/config/tuning.ts'],
    rules: { 'max-lines': 'off' },
  },
)
