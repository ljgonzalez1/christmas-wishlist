import { describe, expect, it } from 'vitest'
import { DEFAULT_PASSWORD_RULES } from '../../shared/password/rule-config'
import { createDefaultPasswordPolicy } from '../../shared/password/policy'
import { sanitizeText } from '../../shared/text/sanitize-text'
import { isInternalPath, sanitizeUrl } from '../../shared/text/url'
import { sanitizeUsername } from '../../shared/text/username'
import { registrationStartSchema } from '../../shared/validation/auth'
import { passwordPolicySchema } from '../../shared/validation/password-policy'
import { categorySchema } from '../../shared/validation/admin-site'

describe('text sanitising', () => {
  it('removes invisible characters and trims', () => {
    expect(sanitizeText('  hola\u200B mundo\u0000 ')).toBe('hola mundo')
  })

  it('keeps usernames private-friendly: lower case, no leading @', () => {
    expect(sanitizeUsername('@Ana.Maria')).toBe('ana.maria')
  })

  it('accepts only http(s) links and internal paths', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBeNull()
    expect(sanitizeUrl('https://tienda.example.com/x')).toBe('https://tienda.example.com/x')
    expect(isInternalPath('/me')).toBe(true)
    expect(isInternalPath('//evil.example')).toBe(false)
  })
})

describe('schemas', () => {
  it('only accepts supported locales', () => {
    const base = { email: 'ana@example.com', instanceId: 'abcdefghijklmnop1234' }
    expect(registrationStartSchema.safeParse({ ...base, locale: 'es_MX' }).success).toBe(true)
    expect(registrationStartSchema.safeParse({ ...base, locale: 'fr_FR' }).success).toBe(false)
  })

  it('validates the password policy with quantities', () => {
    const policy = createDefaultPasswordPolicy()
    expect(passwordPolicySchema.safeParse(policy).success).toBe(true)
    const negative = { ...policy, rules: { ...DEFAULT_PASSWORD_RULES, classes: { ...DEFAULT_PASSWORD_RULES.classes, digit: { ...DEFAULT_PASSWORD_RULES.classes.digit, minimum: -1 } } } }
    expect(passwordPolicySchema.safeParse(negative).success).toBe(false)
    expect(passwordPolicySchema.safeParse({ ...policy, rules: { ...policy.rules, upper_start: true } }).success).toBe(false)
  })

  it('a category needs a name in every language', () => {
    expect(categorySchema.safeParse({ names: { es: 'Libros', en: 'Books' }, emoji: '📚' }).success).toBe(true)
    expect(categorySchema.safeParse({ names: { es: 'Libros' }, emoji: '📚' }).success).toBe(false)
  })
})
