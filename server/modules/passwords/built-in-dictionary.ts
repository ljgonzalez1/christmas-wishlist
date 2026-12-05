import { existsSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import type { DictionaryStatus } from '#shared/contracts/password'
import { createSortedDictionary, type SortedDictionary } from '#shared/password/sorted-dictionary'
import { getAppConfig } from '#server/core/config/app-config'

/** The 1M common-passwords list shipped with the image (absent when the image was built offline). */
export interface DictionaryFile {
  path: string
  /** Pre-compressed copy served to browsers that accept gzip */
  compressedPath: string | null
  available: boolean
  bytes: number
  modifiedAtMs: number
}

let loaded: { path: string, modifiedAtMs: number, dictionary: SortedDictionary } | null = null
let loading: Promise<SortedDictionary> | null = null

export function getBuiltInDictionaryFile(): DictionaryFile {
  const path = getAppConfig().PASSWORD_DICTIONARY_PATH
  const available = existsSync(path)
  const stats = available ? statSync(path) : null
  const compressedPath = `${path}.gz`
  return {
    path,
    compressedPath: existsSync(compressedPath) ? compressedPath : null,
    available,
    bytes: stats?.size ?? 0,
    modifiedAtMs: stats?.mtimeMs ?? 0,
  }
}

async function readDictionary(path: string, modifiedAtMs: number): Promise<SortedDictionary> {
  const dictionary = createSortedDictionary(await readFile(path, 'utf8'))
  loaded = { path, modifiedAtMs, dictionary }
  return dictionary
}

/** The sorted list, loaded once (and again when the file changes); null when the file does not exist. */
export async function loadBuiltInDictionary(): Promise<SortedDictionary | null> {
  const file = getBuiltInDictionaryFile()
  if (!file.available) return null
  if (loaded?.path === file.path && loaded.modifiedAtMs === file.modifiedAtMs) return loaded.dictionary
  loading ??= readDictionary(file.path, file.modifiedAtMs).finally(() => {
    loading = null
  })
  return await loading
}

export async function getBuiltInDictionaryStatus(): Promise<DictionaryStatus> {
  const file = getBuiltInDictionaryFile()
  const dictionary = file.available ? await loadBuiltInDictionary().catch(() => null) : null
  return { available: dictionary !== null, words: dictionary?.size ?? 0, bytes: file.bytes }
}
