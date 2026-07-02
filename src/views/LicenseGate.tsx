import { useState } from 'react'
import { useStore } from '../store'

export default function LicenseGate() {
  const { license, activateLicense } = useStore()
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const activate = async () => {
    setBusy(true)
    setError(null)
    try {
      const status = await activateLicense(key)
      if (status.state !== 'active' && status.state !== 'grace') {
        setError(status.message ?? 'License key rejected.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-charcoal-950/90 backdrop-blur-sm">
      <div className="card w-[440px] border-charcoal-600 shadow-2xl">
        <div className="mb-1 text-center text-3xl">🔐</div>
        <h1 className="text-center text-lg font-bold text-white">Enter Subscription License Key</h1>
        <p className="mt-1 text-center text-sm text-slate-400">
          RAGStem is locked until an active subscription is verified.
        </p>

        {license?.message && (
          <div className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            {license.message}
          </div>
        )}

        <div className="mt-5 space-y-3">
          <input
            className="input text-center font-mono tracking-widest"
            placeholder="XXXX-XXXX-XXXX"
            value={key}
            onChange={(e) => setKey(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === 'Enter' && !busy && void activate()}
            autoFocus
          />
          {error && <div className="text-xs text-red-400">{error}</div>}
          <button className="btn-primary w-full" disabled={busy || !key.trim()} onClick={() => void activate()}>
            {busy ? 'Verifying…' : 'Activate Workspace'}
          </button>
          <button
            className="btn-ghost w-full"
            onClick={() => void window.ragstem.invoke('license:open-checkout')}
          >
            Purchase a subscription →
          </button>
        </div>

        <p className="mt-5 text-[11px] leading-relaxed text-slate-500">
          🔑 License verification pings our secure billing server once every 24 hours strictly to
          evaluate payment status. Your uploaded files, private text vectors, and chat history are
          never accessible during this authentication handshake.
        </p>
      </div>
    </div>
  )
}
