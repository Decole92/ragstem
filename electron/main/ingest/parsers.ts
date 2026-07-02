import fs from 'node:fs/promises'
import path from 'node:path'
import type { PageText } from './chunker'

export const MAX_FILE_BYTES = 500 * 1024 * 1024 // 500MB per file, enforced locally

export interface ParsedDocument {
  pages: PageText[]
  sizeBytes: number
}

const TEXT_EXTENSIONS = new Set(['.txt', '.md', '.csv', '.json', '.log', '.tsv'])

export async function parseFile(filePath: string): Promise<ParsedDocument> {
  const stat = await fs.stat(filePath)
  if (stat.size > MAX_FILE_BYTES) {
    throw new Error('File exceeds the 500MB per-file limit.')
  }
  const ext = path.extname(filePath).toLowerCase()

  if (ext === '.pdf') {
    const { PDFParse } = await import('pdf-parse')
    const buffer = await fs.readFile(filePath)
    const parser = new PDFParse({ data: buffer })
    try {
      const result = await parser.getText()
      return {
        sizeBytes: stat.size,
        pages: result.pages.map((p) => ({ page: p.num, text: p.text })),
      }
    } finally {
      await parser.destroy()
    }
  }

  if (ext === '.docx') {
    const mammoth = await import('mammoth')
    const result = await mammoth.extractRawText({ path: filePath })
    return { sizeBytes: stat.size, pages: [{ page: null, text: result.value }] }
  }

  if (TEXT_EXTENSIONS.has(ext)) {
    const text = await fs.readFile(filePath, 'utf-8')
    return { sizeBytes: stat.size, pages: [{ page: null, text }] }
  }

  throw new Error(
    `Unsupported file type "${ext || 'unknown'}". Supported: PDF, DOCX, TXT, MD, CSV, JSON, LOG, TSV.`
  )
}
