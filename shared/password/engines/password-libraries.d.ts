/**
 * Strength engines used by shared/password/engines.ts (5.1). Several ship no type declarations, and the adapters
 * treat every module as an unknown shape anyway (they validate what they find at run time), so all of them are
 * declared as untyped modules here.
 */
declare module '@zxcvbn-ts/core'
declare module '@zxcvbn-ts/language-common'
declare module '@zxcvbn-ts/language-en'
declare module '@zxcvbn-ts/language-es-es'
declare module '@zxcvbn-ts/language-pt-br'
declare module '@zxcvbn-ts/language-fr'
declare module 'zxcvbn-ts'
declare module '@chaisser/password-strength'
declare module 'fast-password-entropy'
declare module 'tai-password-strength'
