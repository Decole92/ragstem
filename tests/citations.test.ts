import { describe, expect, it } from 'vitest'
import { parseCitations } from '../electron/main/rag/citations'

const sources = [
  { chunkId: 11, documentName: 'Form_1120_Instructions.pdf', page: 4 },
  { chunkId: 12, documentName: 'Form_1120_Instructions.pdf', page: 9 },
  { chunkId: 20, documentName: 'State surtax memo', page: null },
]

describe('parseCitations', () => {
  it('maps page citations to the exact chunk', () => {
    const text =
      'The filing deadline is April 15 [Source: Form_1120_Instructions.pdf - Page 4] and ' +
      'penalties accrue monthly [Source: Form_1120_Instructions.pdf - Page 9].'
    const citations = parseCitations(text, sources)
    expect(citations).toHaveLength(2)
    expect(citations[0].chunkId).toBe(11)
    expect(citations[1].chunkId).toBe(12)
  })

  it('handles Page N/A sources', () => {
    const citations = parseCitations(
      'The 2% surtax applies [Source: State surtax memo - Page N/A].',
      sources
    )
    expect(citations).toEqual([
      {
        marker: '[Source: State surtax memo - Page N/A]',
        chunkId: 20,
        documentName: 'State surtax memo',
        page: null,
      },
    ])
  })

  it('falls back to name-only match when the page is wrong', () => {
    const citations = parseCitations(
      'See [Source: Form_1120_Instructions.pdf - Page 99].',
      sources
    )
    expect(citations).toHaveLength(1)
    expect(citations[0].documentName).toBe('Form_1120_Instructions.pdf')
  })

  it('ignores citations to unknown documents and dedupes repeats', () => {
    const text =
      'A [Source: Unknown.pdf - Page 1] B [Source: State surtax memo - Page N/A] ' +
      'C [Source: State surtax memo - Page N/A]'
    const citations = parseCitations(text, sources)
    expect(citations).toHaveLength(1)
  })
})
