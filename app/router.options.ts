import type { RouterConfig } from '@nuxt/schema'
import { buildOwnRoutePath, OWN_PAGE_ROUTES, OWN_PAGES } from './utils/own-paths'

/**
 * Each own page also answers under any prefix (the user path template is a setting, so the shape and the owner
 * are checked by the access middleware; anything else under these routes is a 404).
 */
export default {
  routes: (routes) => {
    const ownRoutes = OWN_PAGES.flatMap((page) => {
      const original = routes.find(route => route.name === OWN_PAGE_ROUTES[page].routeName)
      return original ? [{ ...original, name: `${String(original.name)}-own`, path: buildOwnRoutePath(page), meta: { ...original.meta, ownPage: page } }] : []
    })
    return routes.concat(ownRoutes)
  },
} satisfies RouterConfig
