import { describe, expect, it } from 'vitest'
import { buildSystemPrompt, precisionInstruction, sourceLabel } from '../electron/main/rag/prompt'

describe('precisionInstruction', () => {
  it('maps the slider to strict / standard / analytical modes', () => {
    expect(precisionInstruction(0)).toMatch(/STRICT/)
    expect(precisionInstruction(0.5)).toMatch(/STANDARD/)
    expect(precisionInstruction(1)).toMatch(/ANALYTICAL/)
  })
})

describe('buildSystemPrompt', () => {
  const chunk = {
    chunkId: 1,
    documentId: 1,
    documentName: 'Tax_Manual.pdf',
    sourceType: 'file' as const,
    page: 7,
    text: 'The standard mileage rate is 67 cents per mile.',
    distance: 0.1,
  }

  it('labels sources exactly as the citation schema expects', () => {
    expect(sourceLabel(chunk)).toBe('Tax_Manual.pdf - Page 7')
    expect(sourceLabel({ documentName: 'Note', page: null })).toBe('Note - Page N/A')
    const prompt = buildSystemPrompt([chunk], 0)
    expect(prompt).toContain('--- Source: Tax_Manual.pdf - Page 7 ---')
    expect(prompt).toContain('The standard mileage rate is 67 cents per mile.')
  })

  it('tells the model when no sources matched', () => {
    expect(buildSystemPrompt([], 0)).toContain('No matching sources')
  })
})
