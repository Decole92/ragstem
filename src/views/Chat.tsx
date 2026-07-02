import { useState } from 'react'
import { useStore } from '../store'
import MessageList from '../components/MessageList'
import SourceInspector from '../components/SourceInspector'

export default function Chat() {
  const {
    conversations,
    activeConversationId,
    selectConversation,
    newConversation,
    sendChat,
    streamingText,
    chatError,
    inspectorChunk,
  } = useStore()
  const [draft, setDraft] = useState('')

  const send = async () => {
    const text = draft.trim()
    if (!text || streamingText !== null) return
    setDraft('')
    await sendChat(text)
  }

  return (
    <div className="flex h-full">
      {/* Conversation list */}
      <div className="flex w-52 shrink-0 flex-col border-r border-charcoal-800 bg-charcoal-900/50">
        <div className="p-3">
          <button className="btn-primary w-full text-xs" onClick={() => void newConversation()}>
            + New chat
          </button>
        </div>
        <div className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
          {conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => void selectConversation(c.id)}
              className={`w-full truncate rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                c.id === activeConversationId
                  ? 'bg-charcoal-800 text-slate-200'
                  : 'text-slate-500 hover:bg-charcoal-850 hover:text-slate-300'
              }`}
            >
              {c.title}
            </button>
          ))}
        </div>
      </div>

      {/* Messages pane */}
      <div className="flex min-w-0 flex-1 flex-col">
        <MessageList />
        {chatError && (
          <div className="mx-6 mb-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {chatError}
          </div>
        )}
        <div className="border-t border-charcoal-800 p-4">
          <div className="flex gap-2">
            <textarea
              className="input min-h-[44px] max-h-40 flex-1 resize-none"
              placeholder="Ask about your indexed documents… (answers cite exact sources)"
              value={draft}
              rows={1}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void send()
                }
              }}
            />
            <button
              className="btn-primary shrink-0 self-end"
              disabled={!draft.trim() || streamingText !== null}
              onClick={() => void send()}
            >
              {streamingText !== null ? '…' : 'Send'}
            </button>
          </div>
        </div>
      </div>

      {/* Source Inspector — slide-out right split pane */}
      {inspectorChunk && <SourceInspector />}
    </div>
  )
}
