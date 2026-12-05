/** Ways to pick a gift photo through a file input: a file, or the phone's back or front camera app. */
export type FileChannel = 'file' | 'back' | 'front'

/** What <PhotoSourceButtons> exposes so "retake" can reopen the same channel. */
export interface PhotoSourceButtonsHandle {
  openFileChannel(channel: FileChannel): void
}
