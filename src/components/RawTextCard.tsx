import { useState } from 'react'

export default function RawTextCard() {
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [status, setStatus] = useState<string | null>(null)

  const submit = async () => {
    const result = await window.ragstem.invoke('ingest:text', { title, text })
    if (result.ok) {
      setStatus('Added to local memory ✓')
      setTitle('')
      setText('')
      setTimeout(() => setStatus(null), 3000)
    } else {
      setStatus(result.error ?? 'Failed to add text.')
    }
  }

  return (
    <section className="card flex flex-col">
      <h2 className="text-sm font-semibold text-white">B · Raw Text Context</h2>
      <p className="mt-1 text-xs text-slate-500">
        Type or paste uncompiled local tax adjustments, direct email snippets, or working notes.
      </p>

      <input
        className="input mt-4"
        placeholder="Title (e.g. 2026 Q2 local surtax adjustment)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <textarea
        className="input mt-3 min-h-[150px] flex-1 resize-none"
        placeholder="Paste or type the text to memorize locally…"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />

      <button className="btn-primary mt-4" disabled={!text.trim()} onClick={() => void submit()}>
        Add to Local Memory
      </button>
      {status && <div className="mt-2 text-xs text-mint-400">{status}</div>}
    </section>
  )
}
