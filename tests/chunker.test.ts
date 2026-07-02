import { describe, expect, it } from 'vitest'
import { chunkPages, chunkText } from '../electron/main/ingest/chunker'

describe('chunkText', () => {
  it('returns empty for blank input', () => {
    expect(chunkText('   \n  ')).toEqual([])
  })

  it('keeps short text as a single chunk', () => {
    expect(chunkText('Section 179 deduction limit is $1,220,000.')).toHaveLength(1)
  })

  it('splits long text into overlapping chunks under the target size', () => {
    const sentence = 'The taxpayer must retain all supporting records for seven years. '
    const text = sentence.repeat(80) // ~5200 chars
    const chunks = chunkText(text)
    expect(chunks.length).toBeGreaterThan(3)
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(1300)
    }
    // Overlap: the head of chunk 2 re-appears inside chunk 1
    expect(chunks[0].includes(chunks[1].slice(0, 30))).toBe(true)
  })

  it('prefers paragraph boundaries', () => {
    const para = 'A'.repeat(700)
    const text = `${para}\n\n${'B'.repeat(700)}`
    const chunks = chunkText(text)
    expect(chunks[0].endsWith('A')).toBe(true)
  })
})

describe('chunkPages', () => {
  it('never crosses page boundaries and preserves page numbers', () => {
    const chunks = chunkPages([
      { page: 1, text: 'X'.repeat(2000) },
      { page: 2, text: 'Short page two.' },
    ])
    const pageOne = chunks.filter((c) => c.page === 1)
    const pageTwo = chunks.filter((c) => c.page === 2)
    expect(pageOne.length).toBeGreaterThan(1)
    expect(pageTwo).toHaveLength(1)
    expect(chunks.map((c) => c.seq)).toEqual(chunks.map((_, i) => i))
  })
})
