import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { INTERNAL_API_PREFIX, INTERNAL_CDN_PREFIX } from '../../shared/network/internal-paths'

/**
 * The first path segments the build itself serves on every page host, read from the code (never a fixed list):
 * page files (app/pages), server routes (server/routes), public files and Nuxt's own. Renaming a page or a route
 * renames it here. No username, member path, API path or bucket path on a page host may use one of them
 * (shared/network/network-problems, server/modules/accounts/reserved-usernames).
 */
export function listBuildSegments(root: string): string[] {
  const segments = new Set<string>(['_nuxt', '__nuxt_error', '__nuxt_island', INTERNAL_API_PREFIX.slice(1), INTERNAL_CDN_PREFIX.slice(1)])
  const readNames = (directory: string): string[] => {
    try {
      return readdirSync(join(root, directory))
    }
    catch {
      return []
    }
  }
  const isDynamic = (name: string): boolean => name.startsWith('[') || name.startsWith('(')
  for (const name of readNames('app/pages')) {
    const segment = name.replace(/\.vue$/, '')
    if (segment !== 'index' && !isDynamic(segment)) segments.add(segment)
  }
  for (const name of readNames('server/routes')) {
    const segment = name.replace(/(?:\.(?:get|post|put|patch|delete|head|options))?\.ts$/, '')
    if (!isDynamic(segment)) segments.add(segment)
  }
  for (const name of readNames('public')) segments.add(name)
  return [...segments].sort()
}
