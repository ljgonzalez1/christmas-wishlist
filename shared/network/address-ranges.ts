/**
 * IPv4/IPv6 addresses and CIDR ranges, for deciding which peers are trusted reverse proxies. Supports the words
 * "loopback", "private" (RFC 1918, unique-local and link-local ranges) and "docker" (its default address pools)
 * besides plain addresses and CIDRs.
 */
export interface AddressRange {
  family: 4 | 6
  network: bigint
  prefixLength: number
}

const IPV4_BITS = 32
const IPV6_BITS = 128
const IPV6_GROUPS = 8
const NAMED_RANGES: Record<string, string[]> = {
  loopback: ['127.0.0.0/8', '::1/128'],
  private: ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '100.64.0.0/10', '169.254.0.0/16', '127.0.0.0/8', 'fc00::/7', 'fe80::/10', '::1/128'],
  // Docker's default address pools (bridge networks and compose projects)
  docker: ['172.16.0.0/12', '192.168.0.0/16'],
}

// BigInt() calls, never "0n" literals: some build steps lower the syntax to a target without them
const ZERO = BigInt(0)
const BYTE_BITS = BigInt(8)
const GROUP_BITS = BigInt(16)
const IPV4_MASK = BigInt(0xffffffff)

function parseIpv4(address: string): bigint | null {
  const parts = address.split('.')
  if (parts.length !== 4) return null
  let value = ZERO
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part) || Number(part) > 255) return null
    value = (value << BYTE_BITS) + BigInt(part)
  }
  return value
}

function expandIpv6Groups(address: string): string[] | null {
  const halves = address.split('::')
  if (halves.length > 2) return null
  const head = halves[0] ? halves[0].split(':') : []
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : []
  const missing = IPV6_GROUPS - head.length - tail.length
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null
  return [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill('0'), ...tail]
}

function parseIpv6(address: string): bigint | null {
  const lastColon = address.lastIndexOf(':')
  const embeddedIpv4 = address.includes('.') ? parseIpv4(address.slice(lastColon + 1)) : null
  const text = embeddedIpv4 === null ? address : `${address.slice(0, lastColon + 1)}0:0`
  const groups = expandIpv6Groups(text)
  if (!groups || groups.some(group => !/^[0-9a-f]{1,4}$/i.test(group))) return null
  const value = groups.reduce((total, group) => (total << GROUP_BITS) + BigInt(`0x${group}`), ZERO)
  return embeddedIpv4 === null ? value : value - (value & IPV4_MASK) + embeddedIpv4
}

/** "::ffff:10.0.0.1" → "10.0.0.1"; brackets and zone ids removed. */
export function normalizeAddress(address: string): string {
  const bare = address.trim().replace(/^\[|\]$/g, '').replace(/%.*$/, '').toLowerCase()
  return bare.startsWith('::ffff:') && bare.includes('.') ? bare.slice('::ffff:'.length) : bare
}

export function parseAddress(address: string): { family: 4 | 6, value: bigint } | null {
  const normalized = normalizeAddress(address)
  const ipv4 = parseIpv4(normalized)
  if (ipv4 !== null) return { family: 4, value: ipv4 }
  const ipv6 = normalized.includes(':') ? parseIpv6(normalized) : null
  return ipv6 === null ? null : { family: 6, value: ipv6 }
}

function parseRange(entry: string): AddressRange | null {
  const [addressText = '', prefixText] = entry.split('/')
  const address = parseAddress(addressText)
  if (!address) return null
  const totalBits = address.family === 4 ? IPV4_BITS : IPV6_BITS
  const prefixLength = prefixText === undefined ? totalBits : Number(prefixText)
  if (!Number.isInteger(prefixLength) || prefixLength < 0 || prefixLength > totalBits) return null
  const hostBits = BigInt(totalBits - prefixLength)
  return { family: address.family, network: (address.value >> hostBits) << hostBits, prefixLength }
}

/** Parses the configured entries; unknown entries are returned separately so start-up can report them. */
export function parseAddressRanges(entries: string[]): { ranges: AddressRange[], invalid: string[] } {
  const ranges: AddressRange[] = []
  const invalid: string[] = []
  for (const entry of entries.flatMap(item => NAMED_RANGES[item] ?? [item])) {
    const range = parseRange(entry)
    if (range) ranges.push(range)
    else invalid.push(entry)
  }
  return { ranges, invalid }
}

export function isAddressInRanges(address: string, ranges: AddressRange[]): boolean {
  const parsed = parseAddress(address)
  if (!parsed) return false
  return ranges.some((range) => {
    if (range.family !== parsed.family) return false
    const hostBits = BigInt((range.family === 4 ? IPV4_BITS : IPV6_BITS) - range.prefixLength)
    return (parsed.value >> hostBits) << hostBits === range.network
  })
}

let loopbackRanges: AddressRange[] | null = null

/** 127.0.0.0/8 or ::1 (also written as ::ffff:127.0.0.1). */
export function isLoopbackAddress(address: string): boolean {
  loopbackRanges ??= parseAddressRanges(['loopback']).ranges
  return isAddressInRanges(normalizeAddress(address), loopbackRanges)
}
