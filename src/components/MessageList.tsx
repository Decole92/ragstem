import { useEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import { useStore } from '../store'
import type { Citation } from '../../electron/shared/ipc-types'

const CITATION_RE = /\[Source:\s*[^\]]+?\s*-\s*Page\s*(?:\d+|N\/A)\s*\]/g

/** Rewrite [Source: … - Page X] markers into markdown links targeting their chunk. */
function linkifyCitations(content: string, citations: Citation[]): string {
  return content.replace(CITATION_RE, (marker) => {
    const citation = citations.find((c) => c.marker === marker)
    if (!citation) return marker
    return `[${marker.slice(1, -1)}](#cite-${citation.chunkId})`
  })
}

function AssistantBody({ content, citations }: { content: string; citations: Citation[] }) {
  const openInspector = useStore((s) => s.openInspector)
  return (
    <div className="md-body text-sm">
      <ReactMarkdown
        components={{
          a: ({ href, children }) => {
            if (href?.startsWith('#cite-')) {
              const chunkId = Number(href.slice('#cite-'.length))
              return (
                <button
                  onClick={() => void openInspector(chunkId)}
                  className="mx-0.5 inline-block rounded bg-navy-700/60 px-1.5 py-0.5 align-baseline text-[11px] font-medium text-blue-200 transition-colors hover:bg-navy-500"
                  title="Open source snippet for compliance cross-checking"
                >
                  {children}
                </button>
              )
            }
            // External links are inert — the sandboxed renderer never navigates.
            return <span className="text-blue-300">{children}</span>
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}

export default function MessageList() {
  const { messages, streamingText } = useStore()
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, streamingText])

  return (
    <div className="flex-1 space-y-4 overflow-y-auto p-6">
      {messages.length === 0 && streamingText === null && (
        <div className="mt-16 text-center text-sm text-slate-500">
          <div className="mb-2 text-3xl">💬</div>
          Ask a question about your locally indexed knowledge.
          <br />
          Every factual answer carries a clickable <span className="text-blue-300">[Source]</span>{' '}
          citation.
        </div>
      )}

      {messages.map((m) =>
        m.role === 'user' ? (
          <div key={m.id} className="flex justify-end">
            <div className="max-w-[70%] rounded-2xl rounded-br-sm bg-navy-700 px-4 py-2.5 text-sm text-white">
              {m.content}
            </div>
          </div>
        ) : (
          <div key={m.id} className="flex">
            <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-charcoal-700 bg-charcoal-900 px-4 py-3">
              <AssistantBody content={linkifyCitations(m.content, m.citations)} citations={m.citations} />
            </div>
          </div>
        )
      )}

      {streamingText !== null && (
        <div className="flex">
          <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-charcoal-700 bg-charcoal-900 px-4 py-3">
            {streamingText === '' ? (
              <div className="text-sm text-slate-500">Retrieving local evidence…</div>
            ) : (
              <div className="md-body whitespace-pre-wrap text-sm">{streamingText}</div>
            )}
          </div>
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  )
}
