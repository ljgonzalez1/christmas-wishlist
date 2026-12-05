/**
 * A word list as ONE sorted text (one lowercase word per line, sorted by UTF-16 code units) with binary search
 * over line offsets: a million words in a few MB, even on phones.
 */
export interface SortedDictionary {
  size: number
  has(word: string): boolean
}

function collectLineStarts(text: string): Uint32Array {
  const starts: number[] = []
  let position = 0
  while (position < text.length) {
    const lineEnd = text.indexOf('\n', position)
    const end = lineEnd === -1 ? text.length : lineEnd
    if (end > position) starts.push(position)
    position = end + 1
  }
  return Uint32Array.from(starts)
}

function readLine(text: string, start: number): string {
  const lineEnd = text.indexOf('\n', start)
  const end = lineEnd === -1 ? text.length : lineEnd
  // Tolerates CRLF files
  return text.slice(start, end > start && text.charCodeAt(end - 1) === 13 ? end - 1 : end)
}

export function createSortedDictionary(text: string): SortedDictionary {
  const starts = collectLineStarts(text)
  return {
    size: starts.length,
    has(word: string): boolean {
      const target = word.toLowerCase()
      let low = 0
      let high = starts.length - 1
      while (low <= high) {
        const middle = (low + high) >>> 1
        const line = readLine(text, starts[middle]!)
        if (line === target) return true
        if (line < target) low = middle + 1
        else high = middle - 1
      }
      return false
    },
  }
}

/** Lowercased, trimmed, de-duplicated and sorted list text, ready for createSortedDictionary. */
export function normalizeWordList(text: string, maxWordLength = 255): string {
  const words = new Set<string>()
  for (const line of text.split(/\r?\n/)) {
    const word = line.trim().toLowerCase()
    // eslint-disable-next-line no-control-regex -- drop lines with control characters
    if (word && word.length <= maxWordLength && !/[\u0000-\u001F]/.test(word)) words.add(word)
  }
  return words.size ? `${[...words].sort().join('\n')}\n` : ''
}
