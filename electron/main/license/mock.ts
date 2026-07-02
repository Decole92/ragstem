import type { LicenseVerifier, VerificationResult } from './types'

const KEY_PATTERN = /^[A-Z0-9]{4}(-[A-Z0-9]{4}){2,3}$/i

/**
 * Development verifier: accepts any well-formed key (e.g. TEST-1234-ABCD)
 * except the reserved invalid key 0000-0000-0000.
 */
export class MockLicenseVerifier implements LicenseVerifier {
  async verify(key: string): Promise<VerificationResult> {
    const normalized = key.trim().toUpperCase()
    if (!KEY_PATTERN.test(normalized)) {
      return { valid: false, message: 'License key format not recognized (expected XXXX-XXXX-XXXX).' }
    }
    if (normalized.startsWith('0000-')) {
      return { valid: false, message: 'This license key is not associated with an active subscription.' }
    }
    const expires = new Date()
    expires.setDate(expires.getDate() + 30)
    return { valid: true, plan: 'Professional', expiresAt: expires.toISOString() }
  }
}
