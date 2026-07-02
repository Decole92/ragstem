import { useStore } from '../store'

const TYPE_LABEL = { file: 'Local file', text: 'Manual entry', web: 'Web capture' } as const

export default function SourceInspector() {
  const { inspectorChunk, closeInspector } = useStore()
  if (!inspectorChunk) return null

  return (
    <aside className="flex w-96 shrink-0 flex-col border-l border-charcoal-700 bg-charcoal-900">
      <header className="flex items-start justify-between border-b border-charcoal-800 p-4">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-mint-400">
            Source Inspector
          </div>
          <div className="mt-1 truncate text-sm font-semibold text-white" title={inspectorChunk.documentName}>
            {inspectorChunk.documentName}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {TYPE_LABEL[inspectorChunk.sourceType]}
            {inspectorChunk.page !== null ? ` · Page ${inspectorChunk.page}` : ''} · Snippet #
            {inspectorChunk.seq + 1}
          </div>
        </div>
        <button
          onClick={closeInspector}
          className="ml-2 rounded-lg px-2 py-1 text-slate-500 hover:bg-charcoal-800 hover:text-slate-200"
          title="Close"
        >
          ✕
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="rounded-lg border border-charcoal-700 bg-charcoal-850 p-3 text-sm leading-relaxed text-slate-300">
          {inspectorChunk.text}
        </div>
        <p className="mt-3 text-[11px] text-slate-600">
          Exact extracted context as stored in your local SQLite/LanceDB index. Cross-check figures
          against this snippet before relying on the answer.
        </p>
        <div className="mt-3 break-all text-[11px] text-slate-600">
          Origin: {inspectorChunk.origin}
        </div>
      </div>
    </aside>
  )
}
