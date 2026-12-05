import { serveSiteAsset } from '#server/modules/site-assets/site-asset-response'

/** /_cdn/assets/{name} (public address: <file entry>/<assets bucket>/{name}): icons, pictures, e-mail images, animations. */
export default defineEventHandler(event => serveSiteAsset(event, getRouterParam(event, 'file') ?? ''))
