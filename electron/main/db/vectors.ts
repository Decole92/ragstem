import path from 'node:path'
import { app } from 'electron'
import * as lancedb from '@lancedb/lancedb'

// Embedded LanceDB vector store — runs fully in-process, no external engine.
const TABLE = 'chunks_vec'

export interface VectorRow {
  chunk_id: number
  document_id: number
  vector: number[]
}

let conn: lancedb.Connection | null = null

async function getConn(): Promise<lancedb.Connection> {
  if (!conn) {
    conn = await lancedb.connect(path.join(app.getPath('userData'), 'lancedb'))
  }
  return conn
}

async function getTable(): Promise<lancedb.Table | null> {
  const db = await getConn()
  const names = await db.tableNames()
  if (!names.includes(TABLE)) return null
  return db.openTable(TABLE)
}

export async function addVectors(rows: VectorRow[]): Promise<void> {
  if (rows.length === 0) return
  const db = await getConn()
  const table = await getTable()
  const data = rows as unknown as Record<string, unknown>[]
  if (table) {
    await table.add(data)
  } else {
    await db.createTable(TABLE, data)
  }
}

export interface VectorHit {
  chunkId: number
  documentId: number
  distance: number
}

export async function searchVectors(vector: number[], k: number): Promise<VectorHit[]> {
  const table = await getTable()
  if (!table) return []
  const results = await table.vectorSearch(vector).limit(k).toArray()
  return results.map((r) => ({
    chunkId: Number(r.chunk_id),
    documentId: Number(r.document_id),
    distance: Number(r._distance ?? 0),
  }))
}

export async function deleteVectorsForDocument(documentId: number): Promise<void> {
  const table = await getTable()
  if (!table) return
  await table.delete(`document_id = ${Number(documentId)}`)
}
