/** SHA-1 as uppercase hex, in pure JavaScript (for browsers without crypto.subtle: plain HTTP on an intranet). */

const INITIAL_STATE = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0]
const ROUND_CONSTANTS = [0x5A827999, 0x6ED9EBA1, 0x8F1BBCDC, 0xCA62C1D6]

function padMessage(bytes: Uint8Array): DataView {
  const padded = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6)
  padded.set(bytes)
  padded[bytes.length] = 0x80
  const view = new DataView(padded.buffer)
  const bitLength = bytes.length * 8
  view.setUint32(padded.length - 4, bitLength >>> 0)
  view.setUint32(padded.length - 8, Math.floor(bitLength / 2 ** 32))
  return view
}

function rotateLeft(value: number, bits: number): number {
  return (value << bits) | (value >>> (32 - bits))
}

function mixRound(round: number, second: number, third: number, fourth: number): number {
  if (round < 20) return (second & third) | (~second & fourth)
  if (round < 40 || round >= 60) return second ^ third ^ fourth
  return (second & third) | (second & fourth) | (third & fourth)
}

function processBlock(view: DataView, offset: number, state: number[]): void {
  const words = new Uint32Array(80)
  for (let index = 0; index < 16; index++) words[index] = view.getUint32(offset + index * 4)
  for (let index = 16; index < 80; index++) words[index] = rotateLeft(words[index - 3]! ^ words[index - 8]! ^ words[index - 14]! ^ words[index - 16]!, 1)
  let [first, second, third, fourth, fifth] = state as [number, number, number, number, number]
  for (let round = 0; round < 80; round++) {
    const temporary = (rotateLeft(first, 5) + mixRound(round, second, third, fourth) + fifth + ROUND_CONSTANTS[Math.floor(round / 20)]! + words[round]!) >>> 0
    fifth = fourth
    fourth = third
    third = rotateLeft(second, 30) >>> 0
    second = first
    first = temporary
  }
  const updated = [first, second, third, fourth, fifth]
  for (let index = 0; index < 5; index++) state[index] = (state[index]! + updated[index]!) >>> 0
}

export function computeSha1Hex(input: string): string {
  const view = padMessage(new TextEncoder().encode(input))
  const state = [...INITIAL_STATE]
  for (let offset = 0; offset < view.byteLength; offset += 64) processBlock(view, offset, state)
  return state.map(word => word.toString(16).padStart(8, '0')).join('').toUpperCase()
}
