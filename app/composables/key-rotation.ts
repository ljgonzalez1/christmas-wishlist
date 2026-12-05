import { getCurrentScope } from 'vue'
import { isRotatableKey, type RotatableKey } from '#shared/contracts/infrastructure'
import { PAGE_PATHS } from '#shared/constants/routes'
import { keyRotationSchema } from '#shared/validation/infrastructure'
import { loadPageData } from '~/utils/page-data'
import { useI18n } from './i18n'
import { useSchemaForm } from './schema-form'
import { useAdminInfrastructureService } from './services'
import { useToast } from './toast'

/**
 * Replacing one of the site's keys from the panel: a typed value or a random one, after the admin's password. A new
 * signing key ends every session (this one too), so the browser goes to the sign-in page.
 */
export async function useKeyRotation() {
  const service = useAdminInfrastructureService()
  const { translate } = useI18n()
  const toast = useToast()
  const { errors, isSaving, submitValidated } = useSchemaForm()
  // The component's scope, kept across the await (the watcher made after it still stops with the page)
  const scope = getCurrentScope()
  const { data: keys, refresh } = await useAsyncData('admin-infrastructure-keys', () => loadPageData(() => service.listKeys()))
  const draft = reactive({ name: 'JWT_SECRET' as RotatableKey, value: '', currentPassword: '' })
  const rotatableNames = computed((): RotatableKey[] => (keys.value ?? []).filter(entry => entry.canRotate).map(entry => entry.name).filter(isRotatableKey))

  const keepRotatableName = (names: RotatableKey[]): void => {
    const [first] = names
    if (first && !names.includes(draft.name)) draft.name = first
  }
  if (scope) scope.run(() => watch(rotatableNames, keepRotatableName, { immediate: true }))
  else watch(rotatableNames, keepRotatableName, { immediate: true })

  const rotateKey = (): Promise<void> => submitValidated(keyRotationSchema, { ...draft }, async (request) => {
    const rotated = await service.rotateKey(request)
    Object.assign(draft, { value: '', currentPassword: '' })
    if (rotated.isSignedOut) return window.location.assign(PAGE_PATHS.signIn)
    toast.showSuccess(translate('admin.infrastructure.keyRotated', { name: rotated.name }))
    await refresh()
  })

  return { keys, rotatableNames, draft, errors, isSaving, rotateKey }
}
