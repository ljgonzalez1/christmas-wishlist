import { describe, expect, it } from 'vitest'
import { isAddressInRanges, normalizeAddress, parseAddressRanges } from '../../shared/network/address-ranges'
import { computeChanges } from '../../app/utils/object-diff'

describe('trusted proxy ranges', () => {
  const { ranges, invalid } = parseAddressRanges(['10.0.0.2', '192.168.1.0/24', 'fd00:1234::/64', 'loopback', 'not-an-ip'])

  it('parses addresses, CIDRs, IPv6 and named ranges and reports the rest', () => {
    expect(invalid).toEqual(['not-an-ip'])
    expect(isAddressInRanges('10.0.0.2', ranges)).toBe(true)
    expect(isAddressInRanges('10.0.0.3', ranges)).toBe(false)
    expect(isAddressInRanges('192.168.1.200', ranges)).toBe(true)
    expect(isAddressInRanges('fd00:1234::abcd', ranges)).toBe(true)
    expect(isAddressInRanges('fd00:1235::1', ranges)).toBe(false)
    expect(isAddressInRanges('127.0.0.1', ranges)).toBe(true)
    expect(isAddressInRanges('::1', ranges)).toBe(true)
  })

  it('normalizes IPv4-mapped IPv6 and brackets', () => {
    expect(normalizeAddress('::ffff:192.168.1.7')).toBe('192.168.1.7')
    expect(isAddressInRanges('::ffff:192.168.1.7', ranges)).toBe(true)
    expect(normalizeAddress('[FD00::1]')).toBe('fd00::1')
  })

  it('"private" covers the usual LAN and Docker ranges', () => {
    const named = parseAddressRanges(['private']).ranges
    for (const address of ['10.1.2.3', '172.17.0.1', '192.168.0.10', '100.64.0.5', 'fc00::1']) expect(isAddressInRanges(address, named)).toBe(true)
    expect(isAddressInRanges('8.8.8.8', named)).toBe(false)
  })
})

describe('change sets for PATCH', () => {
  it('keeps only changed leaves, nested', () => {
    const before = { rules: { length: { minimum: 12, maximum: 15 }, classes: { upper: { minimum: 2 } } }, enabled: true }
    const after = { rules: { length: { minimum: 12, maximum: 20 }, classes: { upper: { minimum: 2 } } }, enabled: true }
    expect(computeChanges(before, after)).toEqual({ rules: { length: { maximum: 20 } } })
  })

  it('treats arrays as a single value and reports nothing when equal', () => {
    expect(computeChanges({ list: [1, 2] }, { list: [1, 2, 3] })).toEqual({ list: [1, 2, 3] })
    expect(computeChanges({ name: 'a' }, { name: 'a' })).toEqual({})
  })
})
