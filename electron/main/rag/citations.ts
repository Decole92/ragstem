import type { Citation } from '../../shared/ipc-types'

export interface CitationSource {
  chunkId: number
  documentName: string
  page: number | null
}

const CITATION_RE = /\[Source:\s*([^\]]+?)\s*-\s*Page\s*(\d+|N\/A)\s*\]/g

/**
 * Match [Source: Name - Page X] markers in a model response back to the
 * retrieved chunks so the UI can open the exact stored snippet.
 */
export function parseCitations(content: string, sources: CitationSource[]): Citation[] {
  const found = new Map<string, Citation>()
  for (const match of content.matchAll(CITATION_RE)) {
    const marker = match[0]
    if (found.has(marker)) continue
    const name = match[1].trim()
    const page = match[2] === 'N/A' ? null : Number(match[2])
    const source =
      sources.find((s) => s.documentName === name && s.page === page) ??
      // Fall back to name-only match if the model dropped/garbled the page.
      sources.find((s) => s.documentName === name)
    if (source) {
      found.set(marker, {
        marker,
        chunkId: source.chunkId,
        documentName: source.documentName,
        page: source.page,
      })
    }
  }
  return [...found.values()]
}
