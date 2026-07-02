// Shared IPC contract between the sandboxed renderer and the main process.
// The renderer may ONLY communicate through these channels via the preload bridge.

export type SourceType = 'file' | 'text' | 'web'
export type DocumentStatus = 'pending' | 'parsing' | 'embedding' | 'indexed' | 'error'

export interface DocumentRow {
  id: number
  name: string
  sourceType: SourceType
  origin: string
  status: DocumentStatus
  errorMsg: string | null
  sizeBytes: number
  pageCount: number
  chunkCount: number
  createdAt: string
}

export interface ChunkDetail {
  id: number
  documentId: number
  documentName: string
  sourceType: SourceType
  origin: string
  page: number | null
  seq: number
  text: string
}

export interface Citation {
  marker: string
  chunkId: number
  documentName: string
  page: number | null
}

export interface ConversationRow {
  id: number
  title: string
  createdAt: string
}

export interface MessageRow {
  id: number
  conversationId: number
  role: 'user' | 'assistant'
  content: string
  citations: Citation[]
  createdAt: string
}

export type RetrievalScope = 3 | 5 | 10

export interface AppSettings {
  /** 0 = Strict / Literal Match … 1 = Analytical / Flexible */
  precision: number
  /** Search Retrieval Scope — top-K chunks */
  topK: RetrievalScope
  model: string
  hasApiKey: boolean
}

export type LicenseState = 'unlicensed' | 'active' | 'grace' | 'invalid'

export interface LicenseStatus {
  state: LicenseState
  plan: string | null
  keyMasked: string | null
  lastCheckedAt: string | null
  expiresAt: string | null
  message?: string
}

export interface IngestProgressEvent {
  documentId: number
  stage: DocumentStatus
  detail?: string
}

export interface ModelProgressEvent {
  status: 'checking' | 'downloading' | 'ready' | 'error'
  file?: string
  progress?: number
  error?: string
}

export interface ChatDeltaEvent {
  conversationId: number
  delta: string
}

export interface ChatDoneEvent {
  conversationId: number
  message: MessageRow
}

export interface ChatErrorEvent {
  conversationId: number
  error: string
}

/** Channels the renderer can invoke (request/response). */
export interface InvokeChannels {
  'settings:get': { args: []; result: AppSettings }
  'settings:update': { args: [Partial<Pick<AppSettings, 'precision' | 'topK' | 'model'>>]; result: AppSettings }
  'settings:set-api-key': { args: [string]; result: { ok: boolean } }
  'dialog:pick-files': { args: []; result: { path: string; name: string }[] }
  'ingest:files': { args: [{ path: string; name: string }[]]; result: { ok: boolean; error?: string } }
  'ingest:text': { args: [{ title: string; text: string }]; result: { ok: boolean; error?: string } }
  'ingest:web': { args: [{ url: string; deepScan: boolean }]; result: { ok: boolean; error?: string } }
  'docs:list': { args: []; result: DocumentRow[] }
  'docs:delete': { args: [number]; result: { ok: boolean } }
  'chunks:get': { args: [number]; result: ChunkDetail | null }
  'chat:list-conversations': { args: []; result: ConversationRow[] }
  'chat:new-conversation': { args: []; result: ConversationRow }
  'chat:get-messages': { args: [number]; result: MessageRow[] }
  'chat:send': { args: [{ conversationId: number; text: string }]; result: { ok: boolean; error?: string } }
  'license:status': { args: []; result: LicenseStatus }
  'license:activate': { args: [string]; result: LicenseStatus }
  'license:open-checkout': { args: []; result: { ok: boolean } }
  'model:ensure': { args: []; result: { ready: boolean } }
}

/** Events pushed from main to the renderer. */
export interface EventChannels {
  'ingest:progress': IngestProgressEvent
  'docs:changed': Record<string, never>
  'model:progress': ModelProgressEvent
  'chat:delta': ChatDeltaEvent
  'chat:done': ChatDoneEvent
  'chat:error': ChatErrorEvent
}

export const INVOKE_CHANNELS: (keyof InvokeChannels)[] = [
  'settings:get',
  'settings:update',
  'settings:set-api-key',
  'dialog:pick-files',
  'ingest:files',
  'ingest:text',
  'ingest:web',
  'docs:list',
  'docs:delete',
  'chunks:get',
  'chat:list-conversations',
  'chat:new-conversation',
  'chat:get-messages',
  'chat:send',
  'license:status',
  'license:activate',
  'license:open-checkout',
  'model:ensure',
]

export const EVENT_CHANNELS: (keyof EventChannels)[] = [
  'ingest:progress',
  'docs:changed',
  'model:progress',
  'chat:delta',
  'chat:done',
  'chat:error',
]

/** API surface exposed on window.ragstem by the preload script. */
export interface RagstemBridge {
  invoke<C extends keyof InvokeChannels>(
    channel: C,
    ...args: InvokeChannels[C]['args']
  ): Promise<InvokeChannels[C]['result']>
  on<C extends keyof EventChannels>(
    channel: C,
    listener: (payload: EventChannels[C]) => void
  ): () => void
  /** Resolve the absolute filesystem path of a dropped File (Electron webUtils). */
  getPathForFile(file: File): string
}
