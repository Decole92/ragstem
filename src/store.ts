import { create } from 'zustand'
import type {
  AppSettings,
  ChunkDetail,
  ConversationRow,
  DocumentRow,
  LicenseStatus,
  MessageRow,
  ModelProgressEvent,
} from '../electron/shared/ipc-types'

export type View = 'studio' | 'chat' | 'parameters'

interface AppState {
  view: View
  license: LicenseStatus | null
  settings: AppSettings | null
  docs: DocumentRow[]
  conversations: ConversationRow[]
  activeConversationId: number | null
  messages: MessageRow[]
  streamingText: string | null
  chatError: string | null
  inspectorChunk: ChunkDetail | null
  modelProgress: ModelProgressEvent | null

  setView: (view: View) => void
  bootstrap: () => Promise<void>
  refreshDocs: () => Promise<void>
  refreshSettings: () => Promise<void>
  refreshLicense: () => Promise<void>
  activateLicense: (key: string) => Promise<LicenseStatus>
  selectConversation: (id: number) => Promise<void>
  newConversation: () => Promise<void>
  sendChat: (text: string) => Promise<void>
  openInspector: (chunkId: number) => Promise<void>
  closeInspector: () => void
  handleDelta: (conversationId: number, delta: string) => void
  handleDone: (conversationId: number, message: MessageRow) => void
  handleChatError: (conversationId: number, error: string) => void
  setModelProgress: (event: ModelProgressEvent) => void
}

const api = () => window.ragstem

export const useStore = create<AppState>((set, get) => ({
  view: 'studio',
  license: null,
  settings: null,
  docs: [],
  conversations: [],
  activeConversationId: null,
  messages: [],
  streamingText: null,
  chatError: null,
  inspectorChunk: null,
  modelProgress: null,

  setView: (view) => set({ view }),

  bootstrap: async () => {
    const [license, settings, docs, conversations] = await Promise.all([
      api().invoke('license:status'),
      api().invoke('settings:get'),
      api().invoke('docs:list'),
      api().invoke('chat:list-conversations'),
    ])
    set({ license, settings, docs, conversations })
    if (conversations.length > 0) {
      await get().selectConversation(conversations[0].id)
    }
  },

  refreshDocs: async () => set({ docs: await api().invoke('docs:list') }),
  refreshSettings: async () => set({ settings: await api().invoke('settings:get') }),
  refreshLicense: async () => set({ license: await api().invoke('license:status') }),

  activateLicense: async (key) => {
    const status = await api().invoke('license:activate', key)
    set({ license: status })
    return status
  },

  selectConversation: async (id) => {
    const messages = await api().invoke('chat:get-messages', id)
    set({ activeConversationId: id, messages, streamingText: null, chatError: null })
  },

  newConversation: async () => {
    const conversation = await api().invoke('chat:new-conversation')
    set((s) => ({
      conversations: [conversation, ...s.conversations],
      activeConversationId: conversation.id,
      messages: [],
      streamingText: null,
      chatError: null,
    }))
  },

  sendChat: async (text) => {
    let conversationId = get().activeConversationId
    if (conversationId === null) {
      await get().newConversation()
      conversationId = get().activeConversationId!
    }
    const optimistic: MessageRow = {
      id: -Date.now(),
      conversationId,
      role: 'user',
      content: text,
      citations: [],
      createdAt: new Date().toISOString(),
    }
    set((s) => ({ messages: [...s.messages, optimistic], streamingText: '', chatError: null }))
    const result = await api().invoke('chat:send', { conversationId, text })
    if (!result.ok) {
      set({ streamingText: null, chatError: result.error ?? 'Failed to send message.' })
    }
    // Refresh titles (first message names the conversation).
    set({ conversations: await api().invoke('chat:list-conversations') })
  },

  openInspector: async (chunkId) => {
    const chunk = await api().invoke('chunks:get', chunkId)
    if (chunk) set({ inspectorChunk: chunk })
  },
  closeInspector: () => set({ inspectorChunk: null }),

  handleDelta: (conversationId, delta) => {
    if (conversationId !== get().activeConversationId) return
    set((s) => ({ streamingText: (s.streamingText ?? '') + delta }))
  },

  handleDone: (conversationId, message) => {
    if (conversationId !== get().activeConversationId) return
    set((s) => ({ messages: [...s.messages, message], streamingText: null }))
  },

  handleChatError: (conversationId, error) => {
    if (conversationId !== get().activeConversationId) return
    set({ streamingText: null, chatError: error })
  },

  setModelProgress: (event) => set({ modelProgress: event }),
}))
