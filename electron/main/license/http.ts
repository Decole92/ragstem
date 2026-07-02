import type { LicenseVerifier, VerificationResult } from './types'

/**
 * Production verifier: POST { licenseKey } to the billing endpoint, expects
 * { valid: boolean, plan?: string, expiresAt?: string, message?: string }.
 * Only the license key is transmitted — never documents, vectors, or chats.
 */
export class HttpLicenseVerifier implements LicenseVerifier {
  constructor(private endpoint: string) {}

  async verify(key: string): Promise<VerificationResult> {
    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ licenseKey: key }),
      signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) {
      throw new Error(`License server responded with HTTP ${response.status}`)
    }
    const data = (await response.json()) as VerificationResult
    return {
      valid: Boolean(data.valid),
      plan: data.plan,
      expiresAt: data.expiresAt ?? null,
      message: data.message,
    }
  }
}
