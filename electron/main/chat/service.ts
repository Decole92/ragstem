import { getDb } from '../db/sqlite'
import { getApiKey, getAppSettings } from '../settings'
import { retrieve } from '../rag/retriever'
import { buildSystemPrompt } from '../rag/prompt'
import { parseCitations } from '../rag/citations'
import { streamChat, type ChatMessage } from '../llm/anthropic'
import type { Citation, ConversationRow, MessageRow } from '../../shared/ipc-types'

// Rolling summarization budget: once the un-summarized history exceeds this
// estimated token count, older turns are condensed into conversations.summary.
const SUMMARY_TOKEN_BUDGET = 6000
const KEEP_RECENT_MESSAGES = 6

export const estimateTokens = (text: string): number => Math.ceil(text.length / 4)

interface MessageDbRow {
  id: number
  conversation_id: number
  seq: number
  role: 'user' | 'assistant'
  content: string
  citations_json: string
  created_at: string
}

function toMessageRow(r: MessageDbRow): MessageRow {
  return {
    id: r.id,
    conversationId: r.conversation_id,
    role: r.role,
    content: r.content,
    citations: JSON.parse(r.citations_json) as Citation[],
    createdAt: r.created_at,
  }
}

export function listConversations(): ConversationRow[] {
  const rows = getDb()
    .prepare(`SELECT id, title, created_at FROM conversations ORDER BY id DESC`)
    .all() as Array<{ id: number; title: string; created_at: string }>
  return rows.map((r) => ({ id: r.id, title: r.title, createdAt: r.created_at }))
}

export function newConversation(): ConversationRow {
  const info = getDb().prepare(`INSERT INTO conversations DEFAULT VALUES`).run()
  const id = Number(info.lastInsertRowid)
  const row = getDb()
    .prepare(`SELECT id, title, created_at FROM conversations WHERE id = ?`)
    .get(id) as { id: number; title: string; created_at: string }
  return { id: row.id, title: row.title, createdAt: row.created_at }
}

export function getMessages(conversationId: number): MessageRow[] {
  const rows = getDb()
    .prepare(`SELECT * FROM messages WHERE conversation_id = ? ORDER BY seq ASC`)
    .all(conversationId) as MessageDbRow[]
  return rows.map(toMessageRow)
}

function insertMessage(
  conversationId: number,
  role: 'user' | 'assistant',
  content: string,
  citations: Citation[]
): MessageRow {
  const db = getDb()
  const next = db
    .prepare(`SELECT COALESCE(MAX(seq), 0) + 1 AS seq FROM messages WHERE conversation_id = ?`)
    .get(conversationId) as { seq: number }
  const info = db
    .prepare(
      `INSERT INTO messages (conversation_id, seq, role, content, citations_json) VALUES (?, ?, ?, ?, ?)`
    )
    .run(conversationId, next.seq, role, content, JSON.stringify(citations))
  const row = db
    .prepare(`SELECT * FROM messages WHERE id = ?`)
    .get(Number(info.lastInsertRowid)) as MessageDbRow
  return toMessageRow(row)
}

export interface SendEmitters {
  onDelta: (delta: string) => void
  onDone: (message: MessageRow) => void
  onError: (error: string) => void
}

export async function sendMessage(
  conversationId: number,
  text: string,
  emit: SendEmitters
): Promise<void> {
  const db = getDb()
  const apiKey = getApiKey()
  if (!apiKey) {
    emit.onError('No Anthropic API key configured. Add one under Parameters.')
    return
  }
  const settings = getAppSettings()

  insertMessage(conversationId, 'user', text, [])

  // Title new conversations from the first prompt.
  db.prepare(
    `UPDATE conversations SET title = ? WHERE id = ? AND title = 'New conversation'`
  ).run(text.slice(0, 60), conversationId)

  try {
    const chunks = await retrieve(text, settings.topK)
    const system = buildSystemPromptWithSummary(conversationId, chunks, settings.precision)
    const history = buildHistory(conversationId)

    const content = await streamChat({
      apiKey,
      model: settings.model,
      system,
      messages: history,
      precision: settings.precision,
      onDelta: emit.onDelta,
    })

    const citations = parseCitations(
      content,
      chunks.map((c) => ({ chunkId: c.chunkId, documentName: c.documentName, page: c.page }))
    )
    const message = insertMessage(conversationId, 'assistant', content, citations)
    emit.onDone(message)

    // Background rolling summarization — never blocks the reply.
    void summarizeIfNeeded(conversationId, apiKey, settings.model).catch(() => {})
  } catch (err) {
    emit.onError(err instanceof Error ? err.message : String(err))
  }
}

function buildSystemPromptWithSummary(
  conversationId: number,
  chunks: Awaited<ReturnType<typeof retrieve>>,
  precision: number
): string {
  const base = buildSystemPrompt(chunks, precision)
  const conv = getDb()
    .prepare(`SELECT summary FROM conversations WHERE id = ?`)
    .get(conversationId) as { summary: string | null } | undefined
  if (conv?.summary) {
    return `${base}\n\nEARLIER CONVERSATION SUMMARY (older turns condensed to protect the context budget):\n${conv.summary}`
  }
  return base
}

function buildHistory(conversationId: number): ChatMessage[] {
  const conv = getDb()
    .prepare(`SELECT summary_upto_seq FROM conversations WHERE id = ?`)
    .get(conversationId) as { summary_upto_seq: number }
  const rows = getDb()
    .prepare(
      `SELECT role, content FROM messages WHERE conversation_id = ? AND seq > ? ORDER BY seq ASC`
    )
    .all(conversationId, conv.summary_upto_seq) as Array<{
    role: 'user' | 'assistant'
    content: string
  }>
  return rows.map((r) => ({ role: r.role, content: r.content }))
}

export async function summarizeIfNeeded(
  conversationId: number,
  apiKey: string,
  model: string
): Promise<void> {
  const db = getDb()
  const conv = db
    .prepare(`SELECT summary, summary_upto_seq FROM conversations WHERE id = ?`)
    .get(conversationId) as { summary: string | null; summary_upto_seq: number } | undefined
  if (!conv) return

  const rows = db
    .prepare(
      `SELECT seq, role, content FROM messages WHERE conversation_id = ? AND seq > ? ORDER BY seq ASC`
    )
    .all(conversationId, conv.summary_upto_seq) as Array<{
    seq: number
    role: string
    content: string
  }>
  if (rows.length <= KEEP_RECENT_MESSAGES) return

  const total = rows.reduce((sum, r) => sum + estimateTokens(r.content), 0)
  if (total <= SUMMARY_TOKEN_BUDGET) return

  const toSummarize = rows.slice(0, rows.length - KEEP_RECENT_MESSAGES)
  const transcript = toSummarize.map((r) => `${r.role.toUpperCase()}: ${r.content}`).join('\n\n')
  const existing = conv.summary ? `EXISTING SUMMARY:\n${conv.summary}\n\n` : ''

  const summary = await streamChat({
    apiKey,
    model,
    system:
      'You condense conversation history for an accounting research assistant. Produce a factual summary under 400 words. Preserve exact figures, tax years, document names, and decisions. Output only the summary.',
    messages: [{ role: 'user', content: `${existing}NEW TURNS TO FOLD IN:\n${transcript}` }],
    precision: 0,
    maxTokens: 1024,
  })

  db.prepare(`UPDATE conversations SET summary = ?, summary_upto_seq = ? WHERE id = ?`).run(
    summary.trim(),
    toSummarize[toSummarize.length - 1].seq,
    conversationId
  )
}
