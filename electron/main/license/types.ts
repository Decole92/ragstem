export interface VerificationResult {
  valid: boolean
  plan?: string
  expiresAt?: string | null
  /** Human-readable reason when valid is false */
  message?: string
}

/**
 * Pluggable licensing backend. The app ships with a mock verifier for
 * development; point HttpLicenseVerifier at a real Lemon Squeezy / Stripe
 * endpoint to go live (set the RAGSTEM_LICENSE_API_URL env var or the
 * `license_api_url` setting).
 */
export interface LicenseVerifier {
  verify(key: string): Promise<VerificationResult>
}
