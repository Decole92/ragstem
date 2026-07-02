import { useState } from 'react'
import { useStore } from '../store'
import type { AppSettings, RetrievalScope } from '../../electron/shared/ipc-types'

const SCOPES: { value: RetrievalScope; label: string }[] = [
  { value: 3, label: 'Fast Scan (Top 3 Chunks)' },
  { value: 5, label: 'Standard Audit (Top 5 Chunks)' },
  { value: 10, label: 'Exhaustive Forensic (Top 10 Chunks)' },
]

export default function Parameters() {
  const { settings, refreshSettings } = useStore()
  const [apiKey, setApiKey] = useState('')
  const [keySaved, setKeySaved] = useState(false)

  if (!settings) return null

  const update = async (patch: Partial<Pick<AppSettings, 'precision' | 'topK' | 'model'>>) => {
    await window.ragstem.invoke('settings:update', patch)
    await refreshSettings()
  }

  const saveKey = async () => {
    await window.ragstem.invoke('settings:set-api-key', apiKey)
    setApiKey('')
    setKeySaved(true)
    setTimeout(() => setKeySaved(false), 3000)
    await refreshSettings()
  }

  return (
    <div className="h-full overflow-y-auto p-8">
      {/* Security Trust Banner — permanently visible, non-interactive */}
      <div
        aria-hidden="true"
        className="pointer-events-none mb-6 select-none rounded-xl border border-mint-600/30 bg-mint-600/10 px-4 py-3 text-sm text-mint-400"
      >
        🛡️ Zero-Cloud-Training Framework Engaged: Outbound metadata, identity tracking headers, and
        raw data-retention tracking parameters are securely stripped before API calls.
      </div>

      <h1 className="text-xl font-bold text-white">Parameters</h1>
      <p className="mt-1 text-sm text-slate-400">
        Compliance-first controls for how RAGStem retrieves and interprets your knowledge base.
      </p>

      <div className="mt-6 max-w-2xl space-y-6">
        <section className="card">
          <h2 className="text-sm font-semibold text-white">
            Accuracy &amp; Interpretation Precision
          </h2>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.precision * 100)}
            onChange={(e) => void update({ precision: Number(e.target.value) / 100 })}
            className="mt-4 w-full accent-mint-500"
          />
          <div className="mt-1 flex justify-between text-xs text-slate-400">
            <span>Strict / Literal Match</span>
            <span>Analytical / Flexible</span>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            For standard accounting and tax compliance tasks, place this slider completely to the
            left to avoid text variance.
          </p>
        </section>

        <section className="card">
          <h2 className="text-sm font-semibold text-white">Audit Context Breadth</h2>
          <label className="mt-3 block text-xs text-slate-400">Search Retrieval Scope</label>
          <select
            className="input mt-1.5"
            value={settings.topK}
            onChange={(e) => void update({ topK: Number(e.target.value) as RetrievalScope })}
          >
            {SCOPES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <p className="mt-3 text-xs text-slate-500">
            Controls how many locally indexed passages are retrieved as evidence for each answer.
          </p>
        </section>

        <section className="card">
          <h2 className="text-sm font-semibold text-white">Frontier LLM Connection</h2>
          <label className="mt-3 block text-xs text-slate-400">Anthropic API key</label>
          <div className="mt-1.5 flex gap-2">
            <input
              type="password"
              className="input"
              placeholder={settings.hasApiKey ? '•••••••••••••••• (saved securely)' : 'sk-ant-…'}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <button className="btn-primary shrink-0" disabled={!apiKey.trim()} onClick={() => void saveKey()}>
              Save
            </button>
          </div>
          {keySaved && <div className="mt-2 text-xs text-mint-400">Key encrypted with the OS keychain ✓</div>}

          <label className="mt-4 block text-xs text-slate-400">Model</label>
          <select
            className="input mt-1.5"
            value={settings.model}
            onChange={(e) => void update({ model: e.target.value })}
          >
            <option value="claude-opus-4-8">Claude Opus 4.8 (most capable)</option>
            <option value="claude-sonnet-4-6">Claude Sonnet 4.6 (fast, supports temperature)</option>
            <option value="claude-haiku-4-5">Claude Haiku 4.5 (fastest, lowest cost)</option>
          </select>
          <p className="mt-3 text-xs text-slate-500">
            Only retrieved snippets and your question are sent at query time — never your full
            documents, index, or file system.
          </p>
        </section>
      </div>
    </div>
  )
}
