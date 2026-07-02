import crypto from 'node:crypto'
import { getDb } from '../db/sqlite'
import { addVectors, deleteVectorsForDocument } from '../db/vectors'
import { embedTexts } from '../embeddings/embedder'
import { chunkPages, type PageText } from './chunker'
import type { DocumentRow, IngestProgressEvent, SourceType } from '../../shared/ipc-types'

export type IngestListener = (event: IngestProgressEvent) => void
const listeners = new Set<IngestListener>()

export function onIngestProgress(listener: IngestListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function emit(event: IngestProgressEvent) {
  for (const l of listeners) l(event)
}

export function contentHash(pages: PageText[]): string {
  const h = crypto.createHash('sha256')
  for (const p of pages) h.update(p.text)
  return h.digest('hex')
}

export function createDocumentRecord(name: string, sourceType: SourceType, origin: string): number {
  const db = getDb()
  const info = db
    .prepare(
      `INSERT INTO documents (name, source_type, origin, status) VALUES (?, ?, ?, 'parsing')`
    )
    .run(name, sourceType, origin)
  emit({ documentId: Number(info.lastInsertRowid), stage: 'parsing' })
  return Number(info.lastInsertRowid)
}

export function failDocument(documentId: number, error: string): void {
  getDb()
    .prepare(`UPDATE documents SET status = 'error', error_msg = ? WHERE id = ?`)
    .run(error, documentId)
  emit({ documentId, stage: 'error', detail: error })
}

/**
 * Core indexing step shared by all three ingestion sources:
 * chunk -> embed locally -> store text in SQLite + vectors in LanceDB.
 */
export async function indexDocument(
  documentId: number,
  pages: PageText[],
  sizeBytes: number
): Promise<void> {
  const db = getDb()
  const hash = contentHash(pages)

  const duplicate = db
    .prepare(
      `SELECT id, name FROM documents WHERE content_hash = ? AND status = 'indexed' AND id != ?`
    )
    .get(hash, documentId) as { id: number; name: string } | undefined
  if (duplicate) {
    throw new Error(`Duplicate content — already indexed as "${duplicate.name}".`)
  }

  const chunks = chunkPages(pages)
  if (chunks.length === 0) {
    throw new Error('No extractable text found in this source.')
  }

  const pageCount = pages.filter((p) => p.page !== null).length
  db.prepare(
    `UPDATE documents SET status = 'embedding', size_bytes = ?, page_count = ?, content_hash = ? WHERE id = ?`
  ).run(sizeBytes, pageCount, hash, documentId)
  emit({ documentId, stage: 'embedding', detail: `${chunks.length} chunks` })

  const vectors = await embedTexts(chunks.map((c) => c.text))

  const insertChunk = db.prepare(
    `INSERT INTO chunks (document_id, seq, page, text) VALUES (?, ?, ?, ?)`
  )
  const chunkIds: number[] = []
  const insertAll = db.transaction(() => {
    for (const chunk of chunks) {
      const info = insertChunk.run(documentId, chunk.seq, chunk.page, chunk.text)
      chunkIds.push(Number(info.lastInsertRowid))
    }
  })
  insertAll()

  await addVectors(
    chunks.map((chunk, i) => ({
      chunk_id: chunkIds[i],
      document_id: documentId,
      vector: vectors[i],
    }))
  )

  db.prepare(`UPDATE documents SET status = 'indexed' WHERE id = ?`).run(documentId)
  emit({ documentId, stage: 'indexed' })
}

export function listDocuments(): DocumentRow[] {
  const rows = getDb()
    .prepare(
      `SELECT d.id, d.name, d.source_type, d.origin, d.status, d.error_msg, d.size_bytes,
              d.page_count, d.created_at,
              (SELECT COUNT(*) FROM chunks c WHERE c.document_id = d.id) AS chunk_count
       FROM documents d ORDER BY d.created_at DESC, d.id DESC`
    )
    .all() as Array<{
    id: number
    name: string
    source_type: SourceType
    origin: string
    status: DocumentRow['status']
    error_msg: string | null
    size_bytes: number
    page_count: number
    chunk_count: number
    created_at: string
  }>
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    sourceType: r.source_type,
    origin: r.origin,
    status: r.status,
    errorMsg: r.error_msg,
    sizeBytes: r.size_bytes,
    pageCount: r.page_count,
    chunkCount: r.chunk_count,
    createdAt: r.created_at,
  }))
}

export async function deleteDocument(documentId: number): Promise<void> {
  await deleteVectorsForDocument(documentId)
  getDb().prepare(`DELETE FROM documents WHERE id = ?`).run(documentId)
}
