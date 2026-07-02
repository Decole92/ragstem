import { describe, expect, it } from 'vitest'
import { MockLicenseVerifier } from '../electron/main/license/mock'

describe('MockLicenseVerifier', () => {
  const verifier = new MockLicenseVerifier()

  it('accepts well-formed keys', async () => {
    const result = await verifier.verify('TEST-1234-ABCD')
    expect(result.valid).toBe(true)
    expect(result.plan).toBe('Professional')
    expect(result.expiresAt).toBeTruthy()
  })

  it('accepts four-segment keys and lowercase input', async () => {
    expect((await verifier.verify('abcd-efgh-1234-5678')).valid).toBe(true)
  })

  it('rejects malformed keys with a message', async () => {
    const result = await verifier.verify('not-a-key')
    expect(result.valid).toBe(false)
    expect(result.message).toMatch(/format/i)
  })

  it('rejects the reserved inactive key', async () => {
    expect((await verifier.verify('0000-0000-0000')).valid).toBe(false)
  })
})
