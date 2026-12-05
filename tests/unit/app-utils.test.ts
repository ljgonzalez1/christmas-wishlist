import { describe, expect, it } from 'vitest'
import { describeDevice } from '../../shared/text/user-agent'
import { formatByteSize, formatUptime } from '../../app/utils/quantity-format'
import { readLinkToken } from '../../app/utils/link-token'

describe('small client helpers', () => {
  it('names browsers and systems from the User-Agent', () => {
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
    expect(describeDevice(iphone)).toEqual({ browser: 'Safari 18.0', system: 'iOS / iPadOS 18.0', kind: 'phone' })
    expect(describeDevice('Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537.36 Edg/130.0').browser).toBe('Edge 130')
    const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'
    expect(describeDevice(android)).toEqual({ browser: 'Chrome 131', system: 'Android 14', kind: 'phone' })
    expect(describeDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.4 Safari/605.1.15').kind).toBe('computer')
  })

  it('formats sizes and uptimes', () => {
    expect(formatByteSize(null)).toBe('—')
    expect(formatByteSize(3 * 1024 * 1024 + 1)).toBe('3.0 MiB')
    expect(formatByteSize(3.5 * 1024 * 1024, ',')).toBe('3,5 MiB')
    expect(formatByteSize(0)).toBe('0 KiB')
    expect(formatByteSize(10)).toBe('1 KiB')
    expect(formatUptime(90_061)).toBe('1 d 1 h')
  })

  it('accepts only well-formed link tokens', () => {
    expect(readLinkToken('a'.repeat(40))).toBe('a'.repeat(40))
    expect(readLinkToken('short')).toBeNull()
    expect(readLinkToken(['a'.repeat(40)])).toBeNull()
  })
})
