import { serveSiteAsset } from '#server/modules/site-assets/site-asset-response'

/** Root alias: browsers and iOS ask for it here even when it is not linked. */
export default defineEventHandler(event => serveSiteAsset(event, 'apple-touch-icon.png'))
