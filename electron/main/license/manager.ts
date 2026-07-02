import crypto from 'node:crypto'
import { getDb } from '../db/sqlite'
import { getSetting, setSetting } from '../settings'
import type { LicenseStatus } from '../../shared/ipc-types'
import type { LicenseVerifier } from './types'
import { MockLicenseVerifier } from './mock'
import { HttpLicenseVerifier } from './http'

export const RECHECK_INTERVAL_MS = 24 * 60 * 60 * 1000 // ping billing server once per 24h
export const OFFLINE_GRACE_MS = 72 * 60 * 60 * 1000 // keep working offline up to 72h

export const CHECKOUT_URL = 'https://ragstem.lemonsqueezy.com/checkout' // TODO: real store URL

interface CachePayload {
  key: string
  plan: string
  expiresAt: string | null
}

function getVerifier(): LicenseVerifier {
  const endpoint = process.env.RAGSTEM_LICENSE_API_URL ?? getSetting('license_api_url')
  return endpoint ? new HttpLicenseVerifier(endpoint) : new MockLicenseVerifier()
}

function hmacSecret(): string {
  let secret = getSetting('license_hmac_secret')
  if (!secret) {
    secret = crypto.randomBytes(32).toString('hex')
    setSetting('license_hmac_secret', secret)
  }
  return secret
}

function sign(payload: string): string {
  return crypto.createHmac('sha256', hmacSecret()).update(payload).digest('hex')
}

export function maskKey(key: string): string {
  const clean = key.trim()
  if (clean.length <= 8) return '••••'
  return `${clean.slice(0, 4)}-••••-${clean.slice(-4)}`
}

interface CacheRow {
  key_masked: string
  payload_json: string
  hmac: string
  last_checked_at: string
}

function readCache(): { payload: CachePayload; masked: string; lastCheckedAt: Date } | null {
  const row = getDb().prepare(`SELECT * FROM license_cache WHERE id = 1`).get() as
    | CacheRow
    | undefined
  if (!row) return null
  if (sign(row.payload_json) !== row.hmac) return null // tampered cache = no license
  try {
    return {
      payload: JSON.parse(row.payload_json) as CachePayload,
      masked: row.key_masked,
      lastCheckedAt: new Date(row.last_checked_at),
    }
  } catch {
    return null
  }
}

function writeCache(payload: CachePayload): void {
  const json = JSON.stringify(payload)
  getDb()
    .prepare(
      `INSERT INTO license_cache (id, key_masked, payload_json, hmac, last_checked_at)
       VALUES (1, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET key_masked = excluded.key_masked,
         payload_json = excluded.payload_json, hmac = excluded.hmac,
         last_checked_at = excluded.last_checked_at`
    )
    .run(maskKey(payload.key), json, sign(json), new Date().toISOString())
}

function clearCache(): void {
  getDb().prepare(`DELETE FROM license_cache WHERE id = 1`).run()
}

function activeStatus(
  cache: NonNullable<ReturnType<typeof readCache>>,
  state: 'active' | 'grace',
  message?: string
): LicenseStatus {
  return {
    state,
    plan: cache.payload.plan,
    keyMasked: cache.masked,
    lastCheckedAt: cache.lastCheckedAt.toISOString(),
    expiresAt: cache.payload.expiresAt,
    message,
  }
}

const UNLICENSED: LicenseStatus = {
  state: 'unlicensed',
  plan: null,
  keyMasked: null,
  lastCheckedAt: null,
  expiresAt: null,
}

export async function getLicenseStatus(): Promise<LicenseStatus> {
  const cache = readCache()
  if (!cache) return UNLICENSED

  const age = Date.now() - cache.lastCheckedAt.getTime()
  if (age < RECHECK_INTERVAL_MS) return activeStatus(cache, 'active')

  // Cache is stale — re-verify with the billing server.
  try {
    const result = await getVerifier().verify(cache.payload.key)
    if (!result.valid) {
      clearCache()
      return { ...UNLICENSED, message: result.message ?? 'Subscription is no longer active.' }
    }
    writeCache({
      key: cache.payload.key,
      plan: result.plan ?? cache.payload.plan,
      expiresAt: result.expiresAt ?? null,
    })
    return activeStatus({ ...cache, lastCheckedAt: new Date() }, 'active')
  } catch {
    // Network failure: honor the offline grace window.
    if (age < OFFLINE_GRACE_MS) {
      return activeStatus(cache, 'grace', 'Could not reach the billing server — running in offline grace period.')
    }
    return {
      ...UNLICENSED,
      state: 'invalid',
      message: 'License could not be re-verified within the 72h offline window. Reconnect to continue.',
    }
  }
}

export async function activateLicense(key: string): Promise<LicenseStatus> {
  const trimmed = key.trim()
  if (!trimmed) return { ...UNLICENSED, state: 'invalid', message: 'Enter a license key.' }
  try {
    const result = await getVerifier().verify(trimmed)
    if (!result.valid) {
      return { ...UNLICENSED, state: 'invalid', message: result.message ?? 'License key rejected.' }
    }
    writeCache({ key: trimmed, plan: result.plan ?? 'Professional', expiresAt: result.expiresAt ?? null })
    return getLicenseStatus()
  } catch (err) {
    return {
      ...UNLICENSED,
      state: 'invalid',
      message: `Could not reach the licensing server: ${err instanceof Error ? err.message : String(err)}`,
    }
  }
}
