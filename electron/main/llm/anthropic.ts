import Anthropic from '@anthropic-ai/sdk'

// Privacy pipeline: requests go directly to the Anthropic API with the user's
// own key. No metadata, user identifiers, or tracking fields are attached —
// only the system prompt (retrieved snippets) and the conversation messages.
// Anthropic API data is not used for model training by default.

/**
 * The `temperature` parameter is rejected (HTTP 400) on Claude Opus 4.7+,
 * Sonnet 5, and Fable 5. On those models the precision slider is applied via
 * the system prompt instead (see rag/prompt.ts).
 */
const MODELS_WITH_TEMPERATURE = new Set([
  'claude-opus-4-6',
  'claude-opus-4-5',
  'claude-sonnet-4-6',
  'claude-sonnet-4-5',
  'claude-haiku-4-5',
])

export function supportsTemperature(model: string): boolean {
  return MODELS_WITH_TEMPERATURE.has(model)
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface StreamChatOptions {
  apiKey: string
  model: string
  system: string
  messages: ChatMessage[]
  /** 0..1 precision slider value; mapped to temperature only where supported */
  precision: number
  maxTokens?: number
  onDelta?: (text: string) => void
}

export async function streamChat(options: StreamChatOptions): Promise<string> {
  const client = new Anthropic({ apiKey: options.apiKey })

  const stream = client.messages.stream({
    model: options.model,
    max_tokens: options.maxTokens ?? 4096,
    system: options.system,
    messages: options.messages,
    ...(supportsTemperature(options.model)
      ? { temperature: Math.min(1, Math.max(0, options.precision)) }
      : {}),
  })

  stream.on('text', (delta) => options.onDelta?.(delta))

  const final = await stream.finalMessage()
  if (final.stop_reason === 'refusal') {
    throw new Error('The model declined to answer this request.')
  }
  return final.content
    .filter((block): block is Anthropic.TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('')
}
