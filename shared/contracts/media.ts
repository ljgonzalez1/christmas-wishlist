/** The photos the installed app keeps on the device (server/modules/images/offline-photos). */
export interface OfflinePhotoList {
  /** Every size of every photo the person may see, smallest sizes first (signed for their session) */
  urls: string[]
  generatedAt: string
}
