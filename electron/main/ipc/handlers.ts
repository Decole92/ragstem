import path from 'node:path'
import { BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { getAppSettings, setApiKey, updateAppSettings } from '../settings'
import {
  createDocumentRecord,
  deleteDocument,
  failDocument,
  indexDocument,
  listDocuments,
  onIngestProgress,
} from '../ingest/pipeline'
import { parseFile } from '../ingest/parsers'
import { crawl } from '../ingest/crawler'
import { getChunkDetail } from '../rag/retriever'
import { ensureEmbedder, onModelProgress } from '../embeddings/embedder'
import {
  getMessages,
  listConversations,
  newConversation,
  sendMessage,
} from '../chat/service'
import { activateLicense, CHECKOUT_URL, getLicenseStatus } from '../license/manager'
import type { EventChannels } from '../../shared/ipc-types'

function broadcast<C extends keyof EventChannels>(channel: C, payload: EventChannels[C]): void {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send(channel, payload)
  }
}

async function requireLicense(): Promise<string | null> {
  const status = await getLicenseStatus()
  if (status.state === 'active' || status.state === 'grace') return null
  return 'A valid subscription license is required.'
}

const errMsg = (err: unknown) => (err instanceof Error ? err.message : String(err))

export function registerIpcHandlers(): void {
  // Push pipeline + model events out to the UI.
  onIngestProgress((event) => {
    broadcast('ingest:progress', event)
    broadcast('docs:changed', {})
  })
  onModelProgress((event) => broadcast('model:progress', event))

  ipcMain.handle('settings:get', () => getAppSettings())

  ipcMain.handle('settings:update', (_e, patch) => {
    if (typeof patch !== 'object' || patch === null) throw new Error('Invalid settings patch')
    return updateAppSettings(patch)
  })

  ipcMain.handle('settings:set-api-key', (_e, key) => {
    if (typeof key !== 'string') throw new Error('Invalid API key')
    setApiKey(key)
    return { ok: true }
  })

  ipcMain.handle('dialog:pick-files', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Documents', extensions: ['pdf', 'docx', 'txt', 'md', 'csv', 'json', 'log', 'tsv'] },
      ],
    })
    return result.filePaths.map((p) => ({ path: p, name: path.basename(p) }))
  })

  ipcMain.handle('ingest:files', async (_e, files) => {
    const gate = await requireLicense()
    if (gate) return { ok: false, error: gate }
    if (!Array.isArray(files)) return { ok: false, error: 'Invalid file list' }
    for (const file of files) {
      if (typeof file?.path !== 'string' || typeof file?.name !== 'string') continue
      const documentId = createDocumentRecord(file.name, 'file', file.path)
      // Fire-and-forget: progress is streamed via ingest:progress events.
      void (async () => {
        try {
          const parsed = await parseFile(file.path)
          await indexDocument(documentId, parsed.pages, parsed.sizeBytes)
        } catch (err) {
          failDocument(documentId, errMsg(err))
        }
      })()
    }
    return { ok: true }
  })

  ipcMain.handle('ingest:text', async (_e, payload) => {
    const gate = await requireLicense()
    if (gate) return { ok: false, error: gate }
    const title = typeof payload?.title === 'string' && payload.title.trim() ? payload.title.trim() : 'Manual note'
    const text = typeof payload?.text === 'string' ? payload.text.trim() : ''
    if (!text) return { ok: false, error: 'Nothing to index — the text is empty.' }
    const documentId = createDocumentRecord(title, 'text', 'manual entry')
    void (async () => {
      try {
        await indexDocument(documentId, [{ page: null, text }], Buffer.byteLength(text))
      } catch (err) {
        failDocument(documentId, errMsg(err))
      }
    })()
    return { ok: true }
  })

  ipcMain.handle('ingest:web', async (_e, payload) => {
    const gate = await requireLicense()
    if (gate) return { ok: false, error: gate }
    const url = typeof payload?.url === 'string' ? payload.url.trim() : ''
    if (!url) return { ok: false, error: 'Enter a URL to scan.' }
    try {
      new URL(url)
    } catch {
      return { ok: false, error: 'That does not look like a valid URL.' }
    }
    void crawl(url, Boolean(payload?.deepScan))
      .catch((err) => {
        // Surface primary-page failures as a failed document row.
        const documentId = createDocumentRecord(url, 'web', url)
        failDocument(documentId, errMsg(err))
      })
      .finally(() => broadcast('docs:changed', {}))
    return { ok: true }
  })

  ipcMain.handle('docs:list', () => listDocuments())

  ipcMain.handle('docs:delete', async (_e, id) => {
    if (!Number.isInteger(id)) throw new Error('Invalid document id')
    await deleteDocument(id)
    broadcast('docs:changed', {})
    return { ok: true }
  })

  ipcMain.handle('chunks:get', (_e, id) => {
    if (!Number.isInteger(id)) throw new Error('Invalid chunk id')
    return getChunkDetail(id)
  })

  ipcMain.handle('chat:list-conversations', () => listConversations())
  ipcMain.handle('chat:new-conversation', () => newConversation())

  ipcMain.handle('chat:get-messages', (_e, conversationId) => {
    if (!Number.isInteger(conversationId)) throw new Error('Invalid conversation id')
    return getMessages(conversationId)
  })

  ipcMain.handle('chat:send', async (_e, payload) => {
    const gate = await requireLicense()
    if (gate) return { ok: false, error: gate }
    const conversationId = payload?.conversationId
    const text = typeof payload?.text === 'string' ? payload.text.trim() : ''
    if (!Number.isInteger(conversationId) || !text) {
      return { ok: false, error: 'Invalid chat request.' }
    }
    void sendMessage(conversationId, text, {
      onDelta: (delta) => broadcast('chat:delta', { conversationId, delta }),
      onDone: (message) => broadcast('chat:done', { conversationId, message }),
      onError: (error) => broadcast('chat:error', { conversationId, error }),
    })
    return { ok: true }
  })

  ipcMain.handle('license:status', () => getLicenseStatus())

  ipcMain.handle('license:activate', (_e, key) => {
    if (typeof key !== 'string') throw new Error('Invalid license key')
    return activateLicense(key)
  })

  ipcMain.handle('license:open-checkout', async () => {
    // Fixed, vetted URL only — the renderer can never open arbitrary links.
    await shell.openExternal(CHECKOUT_URL)
    return { ok: true }
  })

  ipcMain.handle('model:ensure', async () => {
    await ensureEmbedder()
    return { ready: true }
  })
}
