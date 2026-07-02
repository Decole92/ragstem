import { useState, type DragEvent } from 'react'

export default function IngestCard() {
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const ingest = async (files: { path: string; name: string }[]) => {
    if (files.length === 0) return
    const result = await window.ragstem.invoke('ingest:files', files)
    setError(result.ok ? null : (result.error ?? 'Ingestion failed.'))
  }

  const onDrop = async (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const files = Array.from(e.dataTransfer.files).map((f) => ({
      path: window.ragstem.getPathForFile(f),
      name: f.name,
    }))
    await ingest(files)
  }

  const browse = async () => {
    const files = await window.ragstem.invoke('dialog:pick-files')
    await ingest(files)
  }

  return (
    <section className="card flex flex-col">
      <h2 className="text-sm font-semibold text-white">A · Document Ingestion</h2>
      <p className="mt-1 text-xs text-slate-500">PDF, DOCX, TXT, MD, CSV and more.</p>

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => void onDrop(e)}
        onClick={() => void browse()}
        className={`mt-4 flex min-h-[190px] flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging ? 'border-mint-500 bg-mint-500/5' : 'border-charcoal-600 hover:border-navy-500'
        }`}
      >
        <div className="text-3xl">📁</div>
        <p className="mt-3 text-sm font-medium text-slate-300">
          Drop local client folders, financial logs, or tax manuals here.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Max 500MB per file. Processing stays 100% local.
        </p>
        <p className="mt-3 text-[11px] text-slate-600">or click to browse…</p>
      </div>

      <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
        <span className="rounded bg-charcoal-800 px-2 py-1">Parsing File</span>
        <span>→</span>
        <span className="rounded bg-charcoal-800 px-2 py-1">Generating Vector Mappings</span>
        <span>→</span>
        <span className="rounded bg-mint-600/20 px-2 py-1 text-mint-400">Securely Indexed</span>
      </div>

      {error && <div className="mt-3 text-xs text-red-400">{error}</div>}
    </section>
  )
}
