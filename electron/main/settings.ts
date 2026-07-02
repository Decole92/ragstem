import { safeStorage } from 'electron'
import { getDb } from './db/sqlite'
import type { AppSettings, RetrievalScope } from '../shared/ipc-types'

const API_KEY_SETTING = 'anthropic_api_key'

export const DEFAULTS = {
  precision: 0, // Strict / Literal Match — recommended for compliance work
  topK: 5 as RetrievalScope,
  model: 'claude-opus-4-8',
}

export function getSetting(key: string): string | null {
  const row = getDb().prepare(`SELECT value FROM settings WHERE key = ?`).get(key) as
    | { value: string }
    | undefined
  return row?.value ?? null
}

export function setSetting(key: string, value: string): void {
  getDb()
    .prepare(
      `INSERT INTO settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    )
    .run(key, value)
}

export function getAppSettings(): AppSettings {
  const precision = Number(getSetting('precision') ?? DEFAULTS.precision)
  const topKRaw = Number(getSetting('topK') ?? DEFAULTS.topK)
  const topK: RetrievalScope = topKRaw === 3 || topKRaw === 10 ? topKRaw : 5
  return {
    precision: Number.isFinite(precision) ? Math.min(1, Math.max(0, precision)) : 0,
    topK,
    model: getSetting('model') ?? DEFAULTS.model,
    hasApiKey: getApiKey() !== null,
  }
}

export function updateAppSettings(
  patch: Partial<Pick<AppSettings, 'precision' | 'topK' | 'model'>>
): AppSettings {
  if (patch.precision !== undefined) {
    setSetting('precision', String(Math.min(1, Math.max(0, Number(patch.precision)))))
  }
  if (patch.topK !== undefined && [3, 5, 10].includes(Number(patch.topK))) {
    setSetting('topK', String(patch.topK))
  }
  if (patch.model !== undefined && typeof patch.model === 'string' && patch.model.trim()) {
    setSetting('model', patch.model.trim())
  }
  return getAppSettings()
}

// The Anthropic API key is encrypted with the OS keychain (Electron safeStorage)
// and only ever decrypted inside the main process at request time.
export function setApiKey(key: string): void {
  const trimmed = key.trim()
  if (!trimmed) {
    getDb().prepare(`DELETE FROM settings WHERE key = ?`).run(API_KEY_SETTING)
    return
  }
  if (safeStorage.isEncryptionAvailable()) {
    setSetting(API_KEY_SETTING, `enc:${safeStorage.encryptString(trimmed).toString('base64')}`)
  } else {
    setSetting(API_KEY_SETTING, `plain:${Buffer.from(trimmed).toString('base64')}`)
  }
}

export function getApiKey(): string | null {
  const stored = getSetting(API_KEY_SETTING)
  if (!stored) return null
  try {
    if (stored.startsWith('enc:')) {
      return safeStorage.decryptString(Buffer.from(stored.slice(4), 'base64'))
    }
    if (stored.startsWith('plain:')) {
      return Buffer.from(stored.slice(6), 'base64').toString('utf-8')
    }
    return null
  } catch {
    return null
  }
}
