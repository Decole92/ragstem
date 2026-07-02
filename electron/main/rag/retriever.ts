import { getDb } from '../db/sqlite'
import { searchVectors } from '../db/vectors'
import { embedQuery } from '../embeddings/embedder'
import type { ChunkDetail, SourceType } from '../../shared/ipc-types'

export interface RetrievedChunk {
  chunkId: number
  documentId: number
  documentName: string
  sourceType: SourceType
  page: number | null
  text: string
  distance: number
}

export async function retrieve(query: string, topK: number): Promise<RetrievedChunk[]> {
  const vector = await embedQuery(query)
  const hits = await searchVectors(vector, topK)
  if (hits.length === 0) return []

  const db = getDb()
  const stmt = db.prepare(
    `SELECT c.id, c.document_id, c.page, c.text, d.name, d.source_type
     FROM chunks c JOIN documents d ON d.id = c.document_id
     WHERE c.id = ?`
  )
  const out: RetrievedChunk[] = []
  for (const hit of hits) {
    const row = stmt.get(hit.chunkId) as
      | {
          id: number
          document_id: number
          page: number | null
          text: string
          name: string
          source_type: SourceType
        }
      | undefined
    if (!row) continue // vector row orphaned by a deleted document
    out.push({
      chunkId: row.id,
      documentId: row.document_id,
      documentName: row.name,
      sourceType: row.source_type,
      page: row.page,
      text: row.text,
      distance: hit.distance,
    })
  }
  return out
}

export function getChunkDetail(chunkId: number): ChunkDetail | null {
  const row = getDb()
    .prepare(
      `SELECT c.id, c.document_id, c.seq, c.page, c.text, d.name, d.source_type, d.origin
       FROM chunks c JOIN documents d ON d.id = c.document_id WHERE c.id = ?`
    )
    .get(chunkId) as
    | {
        id: number
        document_id: number
        seq: number
        page: number | null
        text: string
        name: string
        source_type: SourceType
        origin: string
      }
    | undefined
  if (!row) return null
  return {
    id: row.id,
    documentId: row.document_id,
    documentName: row.name,
    sourceType: row.source_type,
    origin: row.origin,
    page: row.page,
    seq: row.seq,
    text: row.text,
  }
}
