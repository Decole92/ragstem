import { useEffect } from 'react'
import { useStore } from './store'
import LicenseGate from './views/LicenseGate'
import DataStudio from './views/DataStudio'
import Chat from './views/Chat'
import Parameters from './views/Parameters'

const NAV = [
  { id: 'studio', label: 'Data Studio', icon: '🗂️' },
  { id: 'chat', label: 'AI Chat', icon: '💬' },
  { id: 'parameters', label: 'Parameters', icon: '⚙️' },
] as const

export default function App() {
  const { view, setView, license, bootstrap, refreshDocs, handleDelta, handleDone, handleChatError, setModelProgress, modelProgress } =
    useStore()

  useEffect(() => {
    void bootstrap()
    const offDocs = window.ragstem.on('docs:changed', () => void refreshDocs())
    const offDelta = window.ragstem.on('chat:delta', (e) => handleDelta(e.conversationId, e.delta))
    const offDone = window.ragstem.on('chat:done', (e) => handleDone(e.conversationId, e.message))
    const offErr = window.ragstem.on('chat:error', (e) => handleChatError(e.conversationId, e.error))
    const offModel = window.ragstem.on('model:progress', setModelProgress)
    return () => {
      offDocs()
      offDelta()
      offDone()
      offErr()
      offModel()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const locked = license !== null && license.state !== 'active' && license.state !== 'grace'

  return (
    <div className="flex h-full">
      <aside className="flex w-56 shrink-0 flex-col border-r border-charcoal-700 bg-charcoal-900">
        <div className="px-5 py-6">
          <div className="text-lg font-bold tracking-tight text-white">
            RAG<span className="text-mint-500">Stem</span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Semantic Knowledge Studio</div>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {NAV.map((item) => (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                view === item.id
                  ? 'bg-navy-700 font-semibold text-white'
                  : 'text-slate-400 hover:bg-charcoal-800 hover:text-slate-200'
              }`}
            >
              <span>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="space-y-2 px-5 py-4 text-[11px]">
          {modelProgress && modelProgress.status !== 'ready' && (
            <div className="text-slate-500">
              {modelProgress.status === 'downloading'
                ? `Local model: ${Math.round(modelProgress.progress ?? 0)}%`
                : modelProgress.status === 'error'
                  ? 'Local model unavailable'
                  : 'Preparing local model…'}
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                license?.state === 'active'
                  ? 'bg-mint-500'
                  : license?.state === 'grace'
                    ? 'bg-amber-400'
                    : 'bg-red-500'
              }`}
            />
            <span className="text-slate-400">
              {license?.state === 'active'
                ? `Licensed · ${license.plan}`
                : license?.state === 'grace'
                  ? 'Offline grace period'
                  : 'Unlicensed'}
            </span>
          </div>
          <div className="text-slate-600">🔒 100% local indexing</div>
        </div>
      </aside>

      <main className="relative flex-1 overflow-hidden">
        {view === 'studio' && <DataStudio />}
        {view === 'chat' && <Chat />}
        {view === 'parameters' && <Parameters />}
        {locked && <LicenseGate />}
      </main>
    </div>
  )
}
