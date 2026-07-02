// Page-aware text chunking. Chunks never cross page boundaries so every
// chunk maps to a single citable page.

export interface PageText {
  page: number | null
  text: string
}

export interface Chunk {
  seq: number
  page: number | null
  text: string
}

const TARGET_SIZE = 1200
const OVERLAP = 150

/** Split one block of text into overlapping chunks, preferring paragraph and sentence boundaries. */
export function chunkText(text: string): string[] {
  const clean = text.replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').trim()
  if (!clean) return []
  if (clean.length <= TARGET_SIZE) return [clean]

  const chunks: string[] = []
  let start = 0
  while (start < clean.length) {
    let end = Math.min(start + TARGET_SIZE, clean.length)
    if (end < clean.length) {
      // Prefer to break on a paragraph, then a sentence end, then whitespace.
      const window = clean.slice(start, end)
      const para = window.lastIndexOf('\n\n')
      const sentence = Math.max(
        window.lastIndexOf('. '),
        window.lastIndexOf('.\n'),
        window.lastIndexOf('? '),
        window.lastIndexOf('! ')
      )
      const space = window.lastIndexOf(' ')
      const cut =
        para > TARGET_SIZE * 0.4 ? para : sentence > TARGET_SIZE * 0.4 ? sentence + 1 : space
      if (cut > 0) end = start + cut
    }
    const piece = clean.slice(start, end).trim()
    if (piece) chunks.push(piece)
    if (end >= clean.length) break
    start = Math.max(end - OVERLAP, start + 1)
  }
  return chunks
}

export function chunkPages(pages: PageText[]): Chunk[] {
  const out: Chunk[] = []
  let seq = 0
  for (const { page, text } of pages) {
    for (const piece of chunkText(text)) {
      out.push({ seq: seq++, page, text: piece })
    }
  }
  return out
}
