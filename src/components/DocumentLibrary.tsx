import { useStore } from '../store'
import type { DocumentRow } from '../../electron/shared/ipc-types'

const STAGE_LABEL: Record<DocumentRow['status'], { label: string; cls: string }> = {
  pending: { label: 'Queued', cls: 'bg-charcoal-700 text-slate-300' },
  parsing: { label: 'Parsing File', cls: 'bg-navy-700 text-blue-200' },
  embedding: { label: 'Generating Vector Mappings', cls: 'bg-navy-600 text-blue-100' },
  indexed: { label: 'Securely Indexed', cls: 'bg-mint-600/20 text-mint-400' },
  error: { label: 'Error', cls: 'bg-red-500/20 text-red-400' },
}

const TYPE_ICON = { file: '📄', text: '✏️', web: '🌐' } as const

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export default function DocumentLibrary() {
  const { docs } = useStore()

  return (
    <section className="mt-8">
      <h2 className="mb-3 text-sm font-semibold text-white">
        Local Knowledge Library{' '}
        <span className="font-normal text-slate-500">({docs.length} sources)</span>
      </h2>
      {docs.length === 0 ? (
        <div className="card text-center text-sm text-slate-500">
          Nothing indexed yet — use one of the three cards above to add your first source.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-charcoal-700">
          <table className="w-full text-sm">
            <thead className="bg-charcoal-900 text-left text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Source</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Size</th>
                <th className="px-4 py-2.5 font-medium">Chunks</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {docs.map((doc) => {
                const stage = STAGE_LABEL[doc.status]
                return (
                  <tr key={doc.id} className="border-t border-charcoal-800 bg-charcoal-850">
                    <td className="max-w-[380px] px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span>{TYPE_ICON[doc.sourceType]}</span>
                        <div className="min-w-0">
                          <div className="truncate font-medium text-slate-200">{doc.name}</div>
                          <div className="truncate text-[11px] text-slate-600">{doc.origin}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${stage.cls}`}>
                        {stage.label}
                      </span>
                      {doc.status === 'error' && doc.errorMsg && (
                        <div className="mt-1 max-w-[260px] text-[11px] text-red-400/80">
                          {doc.errorMsg}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-400">{formatSize(doc.sizeBytes)}</td>
                    <td className="px-4 py-2.5 text-slate-400">{doc.chunkCount}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        className="text-xs text-slate-500 hover:text-red-400"
                        onClick={() => void window.ragstem.invoke('docs:delete', doc.id)}
                        title="Remove from local index"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
