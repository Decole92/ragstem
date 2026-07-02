import { useState } from 'react'

export default function CrawlerCard() {
  const [url, setUrl] = useState('')
  const [deepScan, setDeepScan] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  const scan = async () => {
    setStatus('Scanning…')
    const result = await window.ragstem.invoke('ingest:web', { url, deepScan })
    if (result.ok) {
      setStatus('Secure scan started — results appear in the library below.')
      setUrl('')
      setTimeout(() => setStatus(null), 5000)
    } else {
      setStatus(result.error ?? 'Scan failed.')
    }
  }

  return (
    <section className="card flex flex-col">
      <h2 className="text-sm font-semibold text-white">C · Web Ingestion Crawler</h2>
      <p className="mt-1 text-xs text-slate-500">
        Index financial publications — IRS instructions, state tax updates, regulatory pages.
      </p>

      <input
        className="input mt-4"
        placeholder="https://www.irs.gov/instructions/…"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && url.trim() && void scan()}
      />

      <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm text-slate-300">
        <button
          type="button"
          role="switch"
          aria-checked={deepScan}
          onClick={() => setDeepScan(!deepScan)}
          className={`relative h-5 w-9 rounded-full transition-colors ${deepScan ? 'bg-mint-600' : 'bg-charcoal-600'}`}
        >
          <span
            className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${deepScan ? 'left-[18px]' : 'left-0.5'}`}
          />
        </button>
        Crawl immediate subpages? <span className="text-slate-500">(Deep Scan)</span>
      </label>

      <div className="flex-1" />
      <button className="btn-primary mt-4" disabled={!url.trim()} onClick={() => void scan()}>
        Run Secure Scan
      </button>
      {status && <div className="mt-2 text-xs text-slate-400">{status}</div>}
    </section>
  )
}
